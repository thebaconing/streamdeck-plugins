import {
	action,
	type KeyDownEvent,
	SingletonAction,
	type WillAppearEvent,
	type WillDisappearEvent,
} from "@elgato/streamdeck";
import streamDeck from "@elgato/streamdeck";

import { shell } from "../shell.js";

/** Taste: wie Win+D – Desktop anzeigen, erneut drücken holt die Fenster in alter Anordnung zurück. */
@action({ UUID: "com.thebaconing.fenster.minimieren" })
export class MinimizeAll extends SingletonAction {
	private readonly releases = new Map<string, () => void>();

	override onWillAppear(ev: WillAppearEvent): void {
		// Helfer schon beim Erscheinen starten, damit der erste Druck nicht auf PowerShell warten muss.
		if (!this.releases.has(ev.action.id)) this.releases.set(ev.action.id, shell.use());
	}

	override onWillDisappear(ev: WillDisappearEvent): void {
		this.releases.get(ev.action.id)?.();
		this.releases.delete(ev.action.id);
	}

	override async onKeyDown(ev: KeyDownEvent): Promise<void> {
		try {
			await shell.run("toggle");
		} catch (err) {
			streamDeck.logger.error("Desktop umschalten fehlgeschlagen", err);
			await ev.action.showAlert();
		}
	}
}
