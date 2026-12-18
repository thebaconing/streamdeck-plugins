import {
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

import { audio, type Flow, otherFlow } from "../audio.js";
import { renderPicker } from "../render.js";
import { columnOf, parseEffect, parseInterval } from "../lauflicht.js";
import { Painter } from "./painter.js";

type Settings = {
	flow?: Flow;
	/** Wartezeit nach dem letzten Drehen in ms, bevor gewechselt wird; "manual" = nur per Tippen */
	applyDelay?: string;
	/** Lauflicht über alle Regler: "zufall" (Standard), "funke", "ekg", "radar", "flex" oder "aus" */
	effect?: string;
	/** Platz in der Reihe "1"–"4"; ohne Angabe die Spalte am Gerät */
	position?: string;
	/** Abstand der Durchläufe in Sekunden ("5", "10", "15", "30", "60") */
	interval?: string;
};

type Instance = {
	action: DialAction<Settings>;
	settings: Settings;
	painter: Painter;
	unsubscribe: () => void;
	/** Angezeigtes Gerät; undefined = folgt dem Windows-Standard */
	selectedId?: string;
	timer?: NodeJS.Timeout;
	/** Wechsel wurde an Windows geschickt und ist noch nicht bestätigt */
	applying?: NodeJS.Timeout;
};

/** Drehen: Gerät wählen · Drücken: Ausgabe ↔ Eingabe · Tippen: sofort übernehmen */
@action({ UUID: "com.thebaconing.lautstaerke.device" })
export class DeviceDial extends SingletonAction<Settings> {
	private readonly instances = new Map<string, Instance>();

	override onWillAppear(ev: WillAppearEvent<Settings>): void {
		if (!ev.action.isDial()) return;
		const inst: Instance = {
			action: ev.action,
			settings: ev.payload.settings,
			painter: new Painter(ev.action),
			unsubscribe: () => {},
		};
		this.instances.set(ev.action.id, inst);
		inst.painter.setEffect(parseEffect(inst.settings.effect), columnOf(inst.settings.position, inst.action.coordinates.column), parseInterval(inst.settings.interval));
		inst.unsubscribe = audio.subscribe(() => this.onAudio(inst));
	}

	override onWillDisappear(ev: WillDisappearEvent<Settings>): void {
		const inst = this.instances.get(ev.action.id);
		if (!inst) return;
		this.reset(inst);
		inst.unsubscribe();
		inst.painter.dispose();
		this.instances.delete(ev.action.id);
	}

	override onDidReceiveSettings(ev: DidReceiveSettingsEvent<Settings>): void {
		const inst = this.instances.get(ev.action.id);
		if (!inst) return;
		const flowChanged = flowOf(inst.settings) !== flowOf(ev.payload.settings);
		inst.settings = ev.payload.settings;
		if (flowChanged) this.reset(inst);
		inst.painter.setEffect(parseEffect(inst.settings.effect), columnOf(inst.settings.position, inst.action.coordinates.column), parseInterval(inst.settings.interval));
		this.draw(inst);
	}

	override onDialRotate(ev: DialRotateEvent<Settings>): void {
		const inst = this.instances.get(ev.action.id);
		const list = inst && this.devices(inst);
		if (!inst || !list?.length) return;

		const cur = Math.max(0, this.indexOf(inst));
		const next = (((cur + ev.payload.ticks) % list.length) + list.length) % list.length;
		inst.selectedId = list[next]!.id;
		this.clearApplying(inst);

		clearTimeout(inst.timer);
		inst.timer = undefined;
		const delay = inst.settings.applyDelay === "manual" ? null : Number(inst.settings.applyDelay ?? 800);
		if (delay !== null && inst.selectedId !== this.defaultId(inst)) {
			inst.timer = setTimeout(() => this.apply(inst), Number.isFinite(delay) ? delay : 800);
		}
		this.draw(inst);
	}

	override async onDialDown(ev: DialDownEvent<Settings>): Promise<void> {
		const inst = this.instances.get(ev.action.id);
		if (!inst) return;
		this.reset(inst);
		inst.settings = { ...inst.settings, flow: otherFlow(flowOf(inst.settings)) };
		this.draw(inst);
		await inst.action.setSettings(inst.settings);
	}

	override onTouchTap(ev: TouchTapEvent<Settings>): void {
		const inst = this.instances.get(ev.action.id);
		if (inst) this.apply(inst);
	}

	private apply(inst: Instance): void {
		clearTimeout(inst.timer);
		inst.timer = undefined;
		const id = inst.selectedId;
		if (!id || id === this.defaultId(inst)) return;
		audio.setDefault(id);
		// Bis Windows den Wechsel meldet, „wird übernommen …“ zeigen; ohne Antwort zurück auf den Standard.
		this.clearApplying(inst);
		inst.applying = setTimeout(() => {
			inst.applying = undefined;
			if (inst.selectedId !== this.defaultId(inst)) {
				inst.selectedId = undefined;
				void inst.action.showAlert();
			}
			this.draw(inst);
		}, 3000);
		this.draw(inst);
	}

	private onAudio(inst: Instance): void {
		// Wechsel bestätigt oder Gerät verschwunden → wieder dem Standard folgen.
		if (inst.selectedId && inst.selectedId === this.defaultId(inst) && !inst.timer) {
			this.clearApplying(inst);
			inst.selectedId = undefined;
		}
		if (inst.selectedId && !this.devices(inst)?.some((d) => d.id === inst.selectedId)) this.reset(inst);
		this.draw(inst);
	}

	private reset(inst: Instance): void {
		clearTimeout(inst.timer);
		inst.timer = undefined;
		this.clearApplying(inst);
		inst.selectedId = undefined;
	}

	private clearApplying(inst: Instance): void {
		clearTimeout(inst.applying);
		inst.applying = undefined;
	}

	private devices(inst: Instance) {
		const s = audio.state;
		return s.status === "ok" ? s.devices[flowOf(inst.settings)] : undefined;
	}

	private defaultId(inst: Instance): string | null {
		const s = audio.state;
		return s.status === "ok" ? (s[flowOf(inst.settings)].device?.id ?? null) : null;
	}

	private indexOf(inst: Instance): number {
		const list = this.devices(inst) ?? [];
		const id = inst.selectedId ?? this.defaultId(inst);
		return list.findIndex((d) => d.id === id);
	}

	private draw(inst: Instance): void {
		const s = audio.state;
		const flow = flowOf(inst.settings);
		const view =
			s.status === "ok"
				? {
						flow,
						devices: s.devices[flow],
						index: Math.max(0, this.indexOf(inst)),
						defaultId: s[flow].device?.id ?? null,
						pending: !!(inst.timer || inst.applying),
					}
				: null;
		inst.painter.paint(renderPicker(s, view));
	}
}

function flowOf(s: Settings): Flow {
	return s.flow === "input" ? "input" : "output";
}
