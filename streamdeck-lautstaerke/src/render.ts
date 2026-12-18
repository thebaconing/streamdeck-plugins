/**
 * Zeichnet die Anzeigen für den Touchstreifen (200 × 100 px) als SVG.
 * Grundgerüst (frame/text/esc/clip/wrap/toDataUrl/renderMessage) aus streamdeck-wetter/src/render.ts übernommen.
 */
import type { AudioDevice, AudioState, Flow } from "./audio.js";
import { COLORS, mic, speaker } from "./icons.js";

const W = 200;
const H = 100;
// Smaragd-Schriften (Text, Überschriften, Zahlen); dahinter Windows-Schriften, falls sie nicht installiert sind.
const FONT = "Public Sans, Segoe UI, Arial, sans-serif";
const HEAD = "Chakra Petch, Bahnschrift, Segoe UI, sans-serif";
const MONO = "Space Mono, Consolas, monospace";


/** Zahlen als Ziele für das Radar-Lauflicht markieren (siehe lauflicht.ts). */
const ziel = (svg: string) => `<!--ziel-->${svg}<!--/ziel-->`;

const flowColor = (f: Flow) => (f === "output" ? COLORS.output : COLORS.input);

export function toDataUrl(svg: string): string {
	return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

function esc(s: string): string {
	return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
}

function text(x: number, y: number, s: string, size: number, opts: { fill?: string; weight?: number; anchor?: string; family?: string } = {}) {
	return `<text x="${x}" y="${y}" font-family="${opts.family ?? FONT}" font-size="${size}" font-weight="${opts.weight ?? 400}" fill="${opts.fill ?? COLORS.text}" text-anchor="${opts.anchor ?? "start"}">${esc(s)}</text>`;
}

function frame(body: string): string {
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${COLORS.bg}"/>${body}</svg>`;
}

function clip(s: string, max: number): string {
	return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** Kopfzeile oben links; die Richtung ist am Symbol (Lautsprecher/Mikrofon) erkennbar. */
function header(title: string, color: string = COLORS.text): string {
	return text(8, 16, title, 12, { weight: 600, fill: color, family: HEAD });
}

function flowIcon(flow: Flow, x: number, y: number, size: number, opts: { level?: number; muted?: boolean; color?: string } = {}) {
	return flow === "output" ? speaker(x, y, size, opts) : mic(x, y, size, opts);
}

/** Anzahl Schallwellen passend zur Lautstärke, wie das Windows-Symbol. */
function waveLevel(volume: number): number {
	if (volume <= 0.001) return 0;
	if (volume < 0.34) return 1;
	if (volume < 0.67) return 2;
	return 3;
}

function statusMessage(state: AudioState, title: string): string | null {
	if (state.status === "starting") return renderMessage(title, "Verbinde …");
	if (state.status === "error") return renderMessage(title, state.message, true);
	return null;
}

// ---- Lautstärke ---------------------------------------------------------------------------------

export function renderVolume(state: AudioState, flow: Flow): string {
	const msg = statusMessage(state, "Lautstärke");
	if (msg || state.status !== "ok") return msg!;

	const { device, volume, muted } = state[flow];
	if (!device) {
		return frame(
			header("Kein Gerät", COLORS.dim) +
				flowIcon(flow, 6, 30, 40, { level: 0, color: COLORS.faint }) +
				text(56, 54, flow === "output" ? "Kein Ausgabegerät aktiv" : "Kein Mikrofon aktiv", 12, { fill: COLORS.muted }) +
				text(56, 70, "Drücken: wechseln", 10, { fill: COLORS.dim }),
		);
	}

	const pct = Math.round(volume * 100);
	const accent = flowColor(flow);

	// Zwei Zeilen: Gerätename, darunter Treiber/Schnittstelle gedimmt
	const head =
		text(8, 16, clip(device.name, 26), 13, { weight: 600, family: HEAD }) +
		(device.detail ? text(8, 30, clip(device.detail, 34), 10.5, { fill: COLORS.dim }) : "");

	const icon = flowIcon(flow, 4, 35, 40, { level: waveLevel(volume), muted, color: muted ? COLORS.dim : COLORS.text });
	const value = text(194, 70, `${pct}%`, 30, { weight: 700, anchor: "end", fill: muted ? COLORS.dim : COLORS.text, family: MONO });
	const mutedLabel = muted ? text(52, 67, "STUMM", 12, { weight: 700, fill: COLORS.muted, family: HEAD }) : "";

	// Balken mit dezenten Viertelmarken, kantig (Radius 1 wie Griffe/Schieber in der Vorgabe)
	const bx = 8;
	const bw = W - 16;
	const by = 82;
	const bh = 10;
	const fill = Math.max(0, Math.min(1, volume)) * bw;
	const marks = [0.25, 0.5, 0.75]
		.map((f) => `<line x1="${bx + f * bw}" y1="${by + 2}" x2="${bx + f * bw}" y2="${by + bh - 2}" stroke="${COLORS.bg}" stroke-width="1.5" opacity="0.6"/>`)
		.join("");
	const bar =
		`<clipPath id="b"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="1"/></clipPath>` +
		`<g clip-path="url(#b)"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="${COLORS.track}"/>` +
		`<rect x="${bx}" y="${by}" width="${fill}" height="${bh}" fill="${muted ? COLORS.mutedBar : accent}"/>${marks}</g>`;

	return frame(head + icon + mutedLabel + ziel(value) + bar);
}

// ---- Geräteauswahl ------------------------------------------------------------------------------

export type PickerView = {
	flow: Flow;
	devices: AudioDevice[];
	/** Index des angezeigten (ausgewählten) Geräts */
	index: number;
	/** ID des aktuellen Windows-Standardgeräts */
	defaultId: string | null;
	/** Auswahl wird gleich übernommen */
	pending: boolean;
};

export function renderPicker(state: AudioState, view: PickerView | null): string {
	const msg = statusMessage(state, "Audiogerät");
	if (msg || !view) return msg ?? renderMessage("Audiogerät", "Verbinde …");

	const { flow, devices, index, defaultId, pending } = view;
	const accent = flowColor(flow);

	if (devices.length === 0) {
		return frame(
			header("Gerät wählen", COLORS.dim) +
				flowIcon(flow, 6, 30, 40, { level: 0, color: COLORS.faint }) +
				text(56, 54, flow === "output" ? "Keine Ausgabegeräte" : "Keine Eingabegeräte", 12, { fill: COLORS.muted }) +
				text(56, 70, "Drücken: wechseln", 10, { fill: COLORS.dim }),
		);
	}

	const dev = devices[index]!;
	const isDefault = dev.id === defaultId;

	const head = header("Gerät wählen", COLORS.dim) + ziel(text(194, 16, `${index + 1}/${devices.length}`, 11, { fill: COLORS.dim, anchor: "end", family: MONO }));
	const icon = flowIcon(flow, 6, 26, 38, { level: 2, color: isDefault ? accent : COLORS.text });
	const name = text(52, 44, clip(dev.name, 18), 16, { weight: 600, family: HEAD });
	const detail = text(52, 60, clip(dev.detail || " ", 25), 11, { fill: COLORS.dim });

	const status = isDefault
		? text(8, 80, "✓ Standardgerät", 11, { fill: accent, weight: 600 })
		: pending
			? text(8, 80, "wird übernommen …", 11, { fill: COLORS.text })
			: text(8, 80, "Tippen: als Standard setzen", 11, { fill: COLORS.dim });

	// Punktreihe: ein Quadrat je Gerät, Standard farbig, Auswahl größer und hell umrandet (kantig wie die Vorgabe).
	const n = devices.length;
	const gap = Math.min(12, (W - 24) / Math.max(1, n - 1));
	const x0 = W / 2 - ((n - 1) * gap) / 2;
	const dots = devices
		.map((d, i) => {
			const cx = x0 + i * gap;
			const fill = d.id === defaultId ? accent : COLORS.faint;
			const ring = i === index ? `<rect x="${cx - 5}" y="87" width="10" height="10" fill="none" stroke="${COLORS.text}" stroke-width="1.5"/>` : "";
			const r = i === index ? 3 : 2.5;
			return `<rect x="${cx - r}" y="${92 - r}" width="${r * 2}" height="${r * 2}" fill="${fill}"/>${ring}`;
		})
		.join("");

	return frame(head + icon + name + detail + status + dots);
}

// ---- Meldungen ----------------------------------------------------------------------------------

export function renderMessage(title: string, message: string, error = false): string {
	return frame(
		text(8, 17, title, 12, { fill: COLORS.dim, weight: 600, family: HEAD }) +
			speaker(6, 30, 40, { level: 0, color: COLORS.dim }) +
			wrap(message, 22)
				.slice(0, 3)
				.map((line, i) => text(56, 50 + i * 15, line, 12, { fill: error ? COLORS.muted : COLORS.text }))
				.join(""),
	);
}

/** Text an Wortgrenzen in Zeilen von höchstens max Zeichen umbrechen. */
function wrap(s: string, max: number): string[] {
	const lines: string[] = [];
	let line = "";
	for (const word of s.split(/\s+/)) {
		if (line && line.length + 1 + word.length > max) {
			lines.push(line);
			line = word;
		} else {
			line = line ? `${line} ${word}` : word;
		}
	}
	if (line) lines.push(line);
	return lines.map((l) => clip(l, max));
}
