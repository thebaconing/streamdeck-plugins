/**
 * Verbindung zum Fenster-Helfer (helper/fenster.ps1): ein PowerShell-Prozess für alle Tasten,
 * Befehle zeilenweise über stdin, je Befehl eine Antwortzeile über stdout.
 * Prozessverwaltung (Start beim ersten Nutzer, Neustart mit Backoff) aus streamdeck-lautstaerke/src/audio.ts übernommen.
 */
import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

import streamDeck from "@elgato/streamdeck";

export type Command = "toggle";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "helper", "fenster.ps1");
const TIMEOUT = 5000;

type Pending = { resolve: () => void; reject: (err: Error) => void; timer: NodeJS.Timeout };

class ShellHelper {
	private proc?: ChildProcessWithoutNullStreams;
	private users = 0;
	private pending: Pending[] = [];
	private restartDelay = 500;
	private restartTimer?: NodeJS.Timeout;

	/** Helfer vorhalten, solange mindestens eine Taste sichtbar ist; liefert die Freigabe. */
	use(): () => void {
		this.users++;
		this.ensureRunning();
		let released = false;
		return () => {
			if (released) return;
			released = true;
			if (--this.users === 0) this.stop();
		};
	}

	/** Befehl ausführen; erfüllt sich, sobald der Helfer ihn bestätigt hat. */
	run(cmd: Command): Promise<void> {
		this.ensureRunning();
		const proc = this.proc;
		if (!proc?.stdin.writable) return Promise.reject(new Error("Fenster-Helfer läuft nicht"));
		return new Promise((resolve, reject) => {
			const entry: Pending = {
				resolve,
				reject,
				timer: setTimeout(() => {
					// Antwort bleibt aus: Helfer hängt – neu starten, damit spätere Antworten nicht verrutschen.
					this.failAll(new Error(`Keine Antwort auf „${cmd}“`));
					proc.kill();
				}, TIMEOUT),
			};
			this.pending.push(entry);
			proc.stdin.write(`${cmd}\n`);
		});
	}

	private ensureRunning(): void {
		if (this.proc || this.restartTimer) return;

		const proc = spawn(
			"powershell.exe",
			["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", SCRIPT],
			{ windowsHide: true, stdio: "pipe" },
		);
		this.proc = proc;

		createInterface({ input: proc.stdout }).on("line", (line) => this.onLine(line));
		createInterface({ input: proc.stderr }).on("line", (line) => streamDeck.logger.warn(`fenster.ps1: ${line}`));

		proc.on("error", (err) => streamDeck.logger.error("Fenster-Helfer konnte nicht gestartet werden", err));
		proc.on("exit", (code) => {
			if (this.proc !== proc) return; // absichtlich beendet
			this.proc = undefined;
			streamDeck.logger.warn(`Fenster-Helfer beendet (Code ${code})`);
			this.failAll(new Error("Fenster-Helfer abgestürzt"));
			if (this.users === 0) return;
			// Neustart mit wachsender Pause, damit ein dauerhaft defekter Helfer nicht im Kreis läuft.
			this.restartTimer = setTimeout(() => {
				this.restartTimer = undefined;
				this.ensureRunning();
			}, this.restartDelay);
			this.restartDelay = Math.min(this.restartDelay * 2, 30_000);
		});
	}

	private stop(): void {
		clearTimeout(this.restartTimer);
		this.restartTimer = undefined;
		const proc = this.proc;
		this.proc = undefined;
		this.failAll(new Error("Fenster-Helfer beendet"));
		if (proc) {
			proc.stdin.end("quit\n");
			setTimeout(() => proc.kill(), 1000).unref();
		}
	}

	private onLine(line: string): void {
		if (line === "ready") {
			streamDeck.logger.info("Fenster-Helfer bereit");
			this.restartDelay = 500;
			return;
		}
		if (line.startsWith("info ")) {
			streamDeck.logger.info(`fenster.ps1: ${line.slice(5)}`);
			return;
		}
		const entry = this.pending.shift();
		if (!entry) {
			streamDeck.logger.warn(`fenster.ps1: unerwartete Zeile: ${line}`);
			return;
		}
		clearTimeout(entry.timer);
		if (line === "ok") entry.resolve();
		else entry.reject(new Error(line.replace(/^error\s*/, "")));
	}

	private failAll(err: Error): void {
		for (const p of this.pending.splice(0)) {
			clearTimeout(p.timer);
			p.reject(err);
		}
	}
}

export const shell = new ShellHelper();
