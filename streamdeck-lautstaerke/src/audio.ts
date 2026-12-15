/**
 * Verbindung zum AudioHelper (helper/Program.cs): ein Kindprozess für alle Regler,
 * Befehle zeilenweise über stdin, Zustand als JSON-Zeilen über stdout.
 */
import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

import streamDeck from "@elgato/streamdeck";

export type Flow = "output" | "input";
export const FLOW_LABEL: Record<Flow, string> = { output: "Ausgabe", input: "Eingabe" };
export const otherFlow = (f: Flow): Flow => (f === "output" ? "input" : "output");

export type AudioDevice = { id: string; name: string; detail: string };
export type FlowState = { device: AudioDevice | null; volume: number; muted: boolean };

export type AudioState =
	| { status: "starting" }
	| { status: "error"; message: string }
	| { status: "ok"; output: FlowState; input: FlowState; devices: Record<Flow, AudioDevice[]> };

type Listener = (state: AudioState) => void;

const HELPER = path.join(path.dirname(fileURLToPath(import.meta.url)), "helper", "AudioHelper.exe");
const EMPTY: FlowState = { device: null, volume: 0, muted: false };

class AudioService {
	private proc?: ChildProcessWithoutNullStreams;
	private listeners = new Set<Listener>();
	private restartDelay = 500;
	private restartTimer?: NodeJS.Timeout;
	private lastError?: string;
	private data = { output: EMPTY, input: EMPTY, devices: { output: [] as AudioDevice[], input: [] as AudioDevice[] } };
	private seen = new Set<string>();
	state: AudioState = { status: "starting" };

	/** Zustand abonnieren; startet den Helfer beim ersten Abonnenten, beendet ihn beim letzten. */
	subscribe(listener: Listener): () => void {
		this.listeners.add(listener);
		this.ensureRunning();
		listener(this.state);
		return () => {
			this.listeners.delete(listener);
			if (this.listeners.size === 0) this.stop();
		};
	}

	/** Lautstärke um ticks × step ändern (step als Anteil, z. B. 0.02 = 2 %). */
	step(flow: Flow, step: number, ticks: number): void {
		this.send(`step ${flow} ${step} ${ticks}`);
	}

	toggleMute(flow: Flow): void {
		this.send(`togglemute ${flow}`);
	}

	/** Gerät als Windows-Standard (Konsole + Multimedia) festlegen. */
	setDefault(id: string): void {
		this.send(`setdefault ${id}`);
	}

	private send(cmd: string): void {
		this.ensureRunning();
		if (this.proc?.stdin.writable) this.proc.stdin.write(`${cmd}\n`);
	}

	private ensureRunning(): void {
		if (this.proc || this.restartTimer) return;

		const proc = spawn(HELPER, [], { windowsHide: true, stdio: "pipe" });
		this.proc = proc;
		this.seen.clear();

		createInterface({ input: proc.stdout }).on("line", (line) => this.onLine(line));
		createInterface({ input: proc.stderr }).on("line", (line) => streamDeck.logger.warn(`AudioHelper: ${line}`));

		proc.on("error", (err) => {
			streamDeck.logger.error("AudioHelper konnte nicht gestartet werden", err);
			this.lastError = (err as NodeJS.ErrnoException).code === "ENOENT" ? "Helfer fehlt – npm run build" : err.message;
		});
		proc.on("exit", (code) => {
			if (this.proc !== proc) return; // absichtlich beendet
			this.proc = undefined;
			streamDeck.logger.warn(`AudioHelper beendet (Code ${code})`);
			this.publish({ status: "error", message: this.lastError ?? "Audio-Helfer abgestürzt" });
			if (this.listeners.size === 0) return;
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
		if (proc) {
			proc.stdin.end("quit\n");
			setTimeout(() => proc.kill(), 1000).unref();
		}
		this.state = { status: "starting" };
	}

	private onLine(line: string): void {
		let msg: {
			error?: string;
			flow?: Flow;
			device?: AudioDevice | null;
			volume?: number;
			muted?: boolean;
			devices?: Record<Flow, AudioDevice[]>;
		};
		try {
			msg = JSON.parse(line);
		} catch {
			streamDeck.logger.warn(`AudioHelper: unverständliche Zeile: ${line}`);
			return;
		}
		if (msg.error) {
			streamDeck.logger.warn(`AudioHelper: ${msg.error}`);
			this.lastError = msg.error;
			return;
		}
		if (msg.devices) {
			this.data.devices = msg.devices;
			this.seen.add("devices");
		} else if (msg.flow === "output" || msg.flow === "input") {
			this.data[msg.flow] = { device: msg.device ?? null, volume: msg.volume ?? 0, muted: !!msg.muted };
			this.seen.add(msg.flow);
		} else {
			return;
		}
		// Erst anzeigen, wenn nach dem Start alles einmal gemeldet wurde.
		if (this.seen.size < 3) return;
		this.restartDelay = 500;
		this.lastError = undefined;
		this.publish({ status: "ok", ...this.data });
	}

	private publish(state: AudioState): void {
		this.state = state;
		for (const l of this.listeners) l(state);
	}
}

export const audio = new AudioService();
