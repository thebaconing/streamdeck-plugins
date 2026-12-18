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

import { DESIGNS, findDesign, renderClock } from "../render.js";
import { columnOf, parseEffect, parseInterval } from "../lauflicht.js";
import { Painter } from "./painter.js";

type Settings = {
	design?: string;
	/** ACCENTS-Schlüssel oder "auto" */
	color?: string;
	seconds?: boolean;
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
	/** Name des Designs nach dem Wechsel kurz statt des Datums zeigen */
	note?: { text: string; until: number };
};

const NOTE_MS = 1500;

/** Drehen: Design wechseln · Tippen: nächstes Design · Drücken: Sekunden an/aus */
@action({ UUID: "com.thebaconing.uhr.dial" })
export class ClockDial extends SingletonAction<Settings> {
	private readonly instances = new Map<string, Instance>();
	private timer?: NodeJS.Timeout;

	override onWillAppear(ev: WillAppearEvent<Settings>): void {
		if (!ev.action.isDial()) return;
		const inst: Instance = { action: ev.action, settings: ev.payload.settings, painter: new Painter(ev.action) };
		this.instances.set(ev.action.id, inst);
		inst.painter.setEffect(parseEffect(inst.settings.effect), columnOf(inst.settings.position, inst.action.coordinates.column), parseInterval(inst.settings.interval));
		this.draw(inst);
		this.schedule();
	}

	override onWillDisappear(ev: WillDisappearEvent<Settings>): void {
		this.instances.get(ev.action.id)?.painter.dispose();
		this.instances.delete(ev.action.id);
		if (this.instances.size === 0 && this.timer) {
			clearTimeout(this.timer);
			this.timer = undefined;
		}
	}

	override onDidReceiveSettings(ev: DidReceiveSettingsEvent<Settings>): void {
		const inst = this.instances.get(ev.action.id);
		if (!inst) return;
		inst.settings = ev.payload.settings;
		inst.painter.setEffect(parseEffect(inst.settings.effect), columnOf(inst.settings.position, inst.action.coordinates.column), parseInterval(inst.settings.interval));
		this.draw(inst);
	}

	override async onDialRotate(ev: DialRotateEvent<Settings>): Promise<void> {
		const inst = this.instances.get(ev.action.id);
		if (inst) await this.stepDesign(inst, Math.sign(ev.payload.ticks));
	}

	override async onTouchTap(ev: TouchTapEvent<Settings>): Promise<void> {
		const inst = this.instances.get(ev.action.id);
		if (inst) await this.stepDesign(inst, 1);
	}

	override async onDialDown(ev: DialDownEvent<Settings>): Promise<void> {
		const inst = this.instances.get(ev.action.id);
		if (!inst) return;
		const seconds = !inst.settings.seconds;
		inst.note = { text: seconds ? "Sekunden an" : "Sekunden aus", until: Date.now() + NOTE_MS };
		await this.save(inst, { ...inst.settings, seconds });
	}

	private async stepDesign(inst: Instance, step: number): Promise<void> {
		const i = DESIGNS.indexOf(findDesign(inst.settings.design));
		const next = DESIGNS[(i + step + DESIGNS.length) % DESIGNS.length]!;
		inst.note = { text: next.name, until: Date.now() + NOTE_MS };
		await this.save(inst, { ...inst.settings, design: next.id });
	}

	private async save(inst: Instance, settings: Settings): Promise<void> {
		inst.settings = settings;
		this.draw(inst);
		await inst.action.setSettings(settings);
	}

	/** Ein gemeinsamer Takt für alle Regler, jeweils kurz nach dem Sekundenwechsel. */
	private schedule(): void {
		if (this.timer) return;
		const tick = () => {
			for (const inst of this.instances.values()) this.draw(inst);
			this.timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 15);
		};
		this.timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 15);
	}

	private draw(inst: Instance): void {
		const now = new Date();
		if (inst.note && inst.note.until <= now.getTime()) inst.note = undefined;
		inst.painter.paint(
			renderClock(now, {
				design: findDesign(inst.settings.design),
				color: inst.settings.color,
				seconds: inst.settings.seconds === true,
				note: inst.note?.text,
			}),
		);
	}
}
