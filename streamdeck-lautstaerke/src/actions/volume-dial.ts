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
import { renderVolume } from "../render.js";
import { Painter } from "./painter.js";

type Settings = {
	flow?: Flow;
	/** Schrittweite in Prozent je Rasterstufe */
	step?: string | number;
};

type Instance = {
	action: DialAction<Settings>;
	settings: Settings;
	painter: Painter;
	unsubscribe: () => void;
};

/** Drehen: Lautstärke · Drücken: Ausgabe ↔ Eingabe · Tippen: stumm an/aus */
@action({ UUID: "com.thebaconing.lautstaerke.dial" })
export class VolumeDial extends SingletonAction<Settings> {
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
		inst.unsubscribe = audio.subscribe(() => this.draw(inst));
	}

	override onWillDisappear(ev: WillDisappearEvent<Settings>): void {
		this.instances.get(ev.action.id)?.unsubscribe();
		this.instances.delete(ev.action.id);
	}

	override onDidReceiveSettings(ev: DidReceiveSettingsEvent<Settings>): void {
		const inst = this.instances.get(ev.action.id);
		if (!inst) return;
		inst.settings = ev.payload.settings;
		this.draw(inst);
	}

	override onDialRotate(ev: DialRotateEvent<Settings>): void {
		const inst = this.instances.get(ev.action.id);
		if (!inst) return;
		audio.step(flowOf(inst), stepOf(inst) / 100, ev.payload.ticks);
	}

	override async onDialDown(ev: DialDownEvent<Settings>): Promise<void> {
		const inst = this.instances.get(ev.action.id);
		if (!inst) return;
		inst.settings = { ...inst.settings, flow: otherFlow(flowOf(inst)) };
		this.draw(inst);
		await inst.action.setSettings(inst.settings); // Auswahl bleibt nach Neustart erhalten
	}

	override onTouchTap(ev: TouchTapEvent<Settings>): void {
		const inst = this.instances.get(ev.action.id);
		if (inst) audio.toggleMute(flowOf(inst));
	}

	private draw(inst: Instance): void {
		inst.painter.paint(renderVolume(audio.state, flowOf(inst)));
	}
}

function flowOf(inst: Instance): Flow {
	return inst.settings.flow === "input" ? "input" : "output";
}

function stepOf(inst: Instance): number {
	const n = Number(inst.settings.step);
	return Number.isFinite(n) && n > 0 ? Math.min(n, 25) : 2;
}
