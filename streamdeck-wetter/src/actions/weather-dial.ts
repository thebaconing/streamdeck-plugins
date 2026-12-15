import streamDeck, {
	action,
	type DialAction,
	type DialDownEvent,
	type DialRotateEvent,
	type DidReceiveSettingsEvent,
	SingletonAction,
	type TouchTapEvent,
	type WillAppearEvent,
	type WillDisappearEvent,
} from "@elgato/streamdeck";

import { PAGE_COUNT, renderMessage, renderPage, toDataUrl } from "../render.js";
import { fetchWeather, geocode, type WeatherData } from "../weather.js";

type Settings = {
	city?: string;
	threshold?: string | number;
	clearHour?: string | number;
};

type Instance = {
	action: DialAction<Settings>;
	settings: Settings;
	page: number;
	data?: WeatherData;
	timer?: NodeJS.Timeout;
	loading?: Promise<void>;
};

const REFRESH_MS = 15 * 60 * 1000;

@action({ UUID: "com.thebaconing.wetter.dial" })
export class WeatherDial extends SingletonAction<Settings> {
	private readonly instances = new Map<string, Instance>();

	override async onWillAppear(ev: WillAppearEvent<Settings>): Promise<void> {
		if (!ev.action.isDial()) return;
		const inst: Instance = { action: ev.action, settings: ev.payload.settings, page: 0 };
		this.instances.set(ev.action.id, inst);
		inst.timer = setInterval(() => void this.refresh(inst), REFRESH_MS);
		await this.refresh(inst);
	}

	override onWillDisappear(ev: WillDisappearEvent<Settings>): void {
		const inst = this.instances.get(ev.action.id);
		if (inst?.timer) clearInterval(inst.timer);
		this.instances.delete(ev.action.id);
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<Settings>): Promise<void> {
		const inst = this.instances.get(ev.action.id);
		if (!inst) return;
		inst.settings = ev.payload.settings;
		await this.refresh(inst);
	}

	override async onDialRotate(ev: DialRotateEvent<Settings>): Promise<void> {
		const inst = this.instances.get(ev.action.id);
		if (!inst) return;
		const step = Math.sign(ev.payload.ticks);
		inst.page = (inst.page + step + PAGE_COUNT) % PAGE_COUNT;
		await this.draw(inst);
	}

	override async onTouchTap(ev: TouchTapEvent<Settings>): Promise<void> {
		const inst = this.instances.get(ev.action.id);
		if (!inst) return;
		inst.page = (inst.page + 1) % PAGE_COUNT;
		await this.draw(inst);
	}

	override async onDialDown(ev: DialDownEvent<Settings>): Promise<void> {
		const inst = this.instances.get(ev.action.id);
		if (!inst) return;
		inst.data = undefined; // "Lade …" anzeigen, damit der Druck sichtbar quittiert wird
		await this.refresh(inst);
	}

	private refresh(inst: Instance): Promise<void> {
		// Parallele Aufrufe (Timer + Druck) zusammenfassen.
		inst.loading ??= this.load(inst).finally(() => (inst.loading = undefined));
		return inst.loading;
	}

	private async load(inst: Instance): Promise<void> {
		const city = inst.settings.city?.trim();
		if (!city) {
			inst.data = undefined;
			await this.show(inst, renderMessage("Wetter", "Ort in den Einstellungen setzen"));
			return;
		}
		if (!inst.data) await this.show(inst, renderMessage(city, "Lade Wetter …"));

		try {
			const loc = await geocode(city);
			inst.data = await fetchWeather(loc, {
				thresholdCm: toNumber(inst.settings.threshold, 2),
				clearHour: toNumber(inst.settings.clearHour, 7),
			});
			await this.draw(inst);
		} catch (err) {
			streamDeck.logger.error("Wetter laden fehlgeschlagen", err);
			// Alte Daten weiter anzeigen, falls vorhanden; sonst Fehler zeigen.
			if (inst.data) {
				await this.draw(inst);
				await inst.action.showAlert();
			} else {
				await this.show(inst, renderMessage(city, err instanceof Error ? err.message : "Fehler", true));
			}
		}
	}

	private async draw(inst: Instance): Promise<void> {
		if (!inst.data) return this.refresh(inst);
		await this.show(inst, renderPage(inst.data, inst.page));
	}

	private async show(inst: Instance, svg: string): Promise<void> {
		await inst.action.setFeedback({ canvas: toDataUrl(svg) });
	}
}

function toNumber(v: string | number | undefined, fallback: number): number {
	const n = typeof v === "number" ? v : Number.parseFloat(String(v ?? "").replace(",", "."));
	return Number.isFinite(n) ? n : fallback;
}
