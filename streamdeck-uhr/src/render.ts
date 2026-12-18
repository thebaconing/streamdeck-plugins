/**
 * Zeichnet die Uhr für den Touchstreifen (200 × 100 px) als SVG.
 * Oben die Wochentage als Anfangsbuchstaben (heute markiert), mittig groß die Uhrzeit, unten TT.MM.JJJJ.
 * Ohne Imports, damit scripts/make-icons.ts und scripts/preview.ts sie direkt mit Node laden können.
 * Rahmen und text()-Helfer aus streamdeck-wetter/src/render.ts übernommen; Farben und Schriften nach der Smaragd-Designvorgabe v0.3.
 */
const W = 200;
const H = 100;
// Smaragd-Schriften; dahinter Windows-Schriften, falls sie nicht installiert sind.
const FONT = "Public Sans, Segoe UI, Arial, sans-serif";
const HEAD = "Chakra Petch, Bahnschrift, Segoe UI, sans-serif";
const MONO = "Space Mono, Consolas, monospace";

export const COLORS = {
	bg: "#10140B",
	text: "#EDE6D6",
	dim: "#C5C8B5",
	faint: "#8F9281",
	accent: "#A6CF6B",
};

/** Auswählbare Akzentfarben (Einstellung „Farbe“); "auto" nimmt die Farbe des Designs. */
export const ACCENTS: Record<string, string> = {
	smaragd: "#A6CF6B",
	messing: "#E2BE6A",
	blau: "#4aa3ff",
	gruen: "#39e07a",
	tuerkis: "#2ee6d6",
	orange: "#ffa53d",
	rot: "#ff5a5a",
	lila: "#b58cff",
	weiss: "#EDE6D6",
};

type FontDesign = {
	id: string;
	name: string;
	kind: "font";
	family: string;
	weight: number;
	/** Schriftgröße für HH:MM bzw. HH:MM:SS */
	size: number;
	sizeSec: number;
	/** Höhe der Ziffern relativ zur Schriftgröße (für die senkrechte Zentrierung) */
	digitHeight: number;
	accent: string;
	/** Zeit in der Akzentfarbe statt in Weiß */
	coloredTime: boolean;
};
type ShapeDesign<K extends string> = { id: string; name: string; kind: K; accent: string; coloredTime: true };
export type Design = FontDesign | ShapeDesign<"segment"> | ShapeDesign<"dots">;

export const DESIGNS: Design[] = [
	{ id: "klar", name: "Klar", kind: "font", family: HEAD, weight: 700, size: 56, sizeSec: 44, digitHeight: 0.7, accent: ACCENTS.smaragd, coloredTime: false },
	{ id: "duenn", name: "Dünn", kind: "font", family: "Segoe UI Light, Segoe UI, Arial, sans-serif", weight: 300, size: 58, sizeSec: 44, digitHeight: 0.7, accent: ACCENTS.smaragd, coloredTime: false },
	{ id: "technisch", name: "Technisch", kind: "font", family: "Bahnschrift, DIN Alternate, Arial Narrow, sans-serif", weight: 600, size: 58, sizeSec: 46, digitHeight: 0.7, accent: ACCENTS.messing, coloredTime: false },
	{ id: "kraeftig", name: "Kräftig", kind: "font", family: "Impact, Arial Black, sans-serif", weight: 400, size: 60, sizeSec: 48, digitHeight: 0.78, accent: ACCENTS.rot, coloredTime: false },
	{ id: "terminal", name: "Terminal", kind: "font", family: "Consolas, Cascadia Mono, Menlo, monospace", weight: 700, size: 52, sizeSec: 38, digitHeight: 0.64, accent: ACCENTS.gruen, coloredTime: true },
	{ id: "klassisch", name: "Klassisch", kind: "font", family: "Cambria, Times New Roman, serif", weight: 400, size: 56, sizeSec: 44, digitHeight: 0.66, accent: ACCENTS.messing, coloredTime: true },
	{ id: "digital", name: "Digital", kind: "segment", accent: ACCENTS.gruen, coloredTime: true },
	{ id: "punkte", name: "Punktmatrix", kind: "dots", accent: ACCENTS.orange, coloredTime: true },
];

export function findDesign(id: string | undefined): Design {
	return DESIGNS.find((d) => d.id === id) ?? DESIGNS[0]!;
}

export type ClockOptions = {
	design: Design;
	/** Akzentfarbe (ACCENTS-Schlüssel) oder "auto" */
	color?: string;
	seconds: boolean;
	/** Statt des Datums kurz einen Hinweis zeigen, z. B. den Namen des Designs nach dem Drehen */
	note?: string;
};

const WEEKDAYS = ["M", "D", "M", "D", "F", "S", "S"];

export function toDataUrl(svg: string): string {
	return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

function esc(s: string): string {
	return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
}

function text(
	x: number,
	y: number,
	s: string,
	size: number,
	opts: { fill?: string; weight?: number; anchor?: string; family?: string } = {},
): string {
	return `<text x="${x}" y="${y}" font-family="${opts.family ?? FONT}" font-size="${size}" font-weight="${opts.weight ?? 400}" fill="${opts.fill ?? COLORS.text}" text-anchor="${opts.anchor ?? "start"}">${esc(s)}</text>`;
}

function frame(body: string): string {
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${COLORS.bg}"/>${body}</svg>`;
}

const pad = (n: number) => String(n).padStart(2, "0");
/** Zahlen als Ziele für das Radar-Lauflicht markieren (siehe lauflicht.ts). */
const ziel = (svg: string) => `<!--ziel-->${svg}<!--/ziel-->`;

export function renderClock(now: Date, opts: ClockOptions): string {
	const { design } = opts;
	const accent = opts.color && ACCENTS[opts.color] ? ACCENTS[opts.color]! : design.accent;
	const timeColor = design.coloredTime ? accent : COLORS.text;

	// Wochentage: Montag zuerst, heute als gefülltes Feld in der Akzentfarbe.
	const today = (now.getDay() + 6) % 7;
	const week = WEEKDAYS.map((letter, i) => {
		const cx = W / 2 + (i - 3) * 21;
		if (i !== today) return text(cx, 16, letter, 11, { fill: COLORS.faint, weight: 600, anchor: "middle", family: HEAD });
		return (
			`<rect x="${cx - 8.5}" y="4" width="17" height="15" rx="2" fill="${accent}"/>` +
			text(cx, 16, letter, 11, { fill: COLORS.bg, weight: 700, anchor: "middle", family: HEAD })
		);
	}).join("");

	const parts = [pad(now.getHours()), pad(now.getMinutes())];
	if (opts.seconds) parts.push(pad(now.getSeconds()));
	const time = parts.join(":");

	// Zeitfeld zwischen Wochentagen (bis y = 20) und Datum (ab y = 82), Mitte bei y = 51.
	const cy = 51;
	let clock: string;
	if (design.kind === "segment") clock = segmentTime(time, cy, timeColor);
	else if (design.kind === "dots") clock = dotTime(time, cy, timeColor);
	else {
		const size = opts.seconds ? design.sizeSec : design.size;
		const baseline = cy + (size * design.digitHeight) / 2;
		clock = text(W / 2, baseline, time, size, { family: design.family, weight: design.weight, fill: timeColor, anchor: "middle" });
	}

	const bottom = opts.note
		? text(W / 2, 94, opts.note, 13, { fill: accent, weight: 600, anchor: "middle", family: HEAD })
		: text(W / 2, 94, `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()}`, 13, {
				fill: COLORS.dim,
				weight: 400,
				anchor: "middle",
				family: MONO,
			});

	return frame(week + ziel(clock) + (opts.note ? bottom : ziel(bottom)));
}

// ---- Siebensegment ------------------------------------------------------------------------------

/** Welche Segmente (a–g) je Ziffer leuchten. */
const SEGMENTS: Record<string, string> = {
	"0": "abcdef",
	"1": "bc",
	"2": "abdeg",
	"3": "abcdg",
	"4": "bcfg",
	"5": "acdfg",
	"6": "acdefg",
	"7": "abc",
	"8": "abcdefg",
	"9": "abcdfg",
};

function segmentTime(time: string, cy: number, color: string): string {
	const seconds = time.length > 5;
	const s = seconds ? 0.66 : 0.86;
	const dw = 30 * s; // Ziffernbreite
	const dh = 56 * s; // Ziffernhöhe
	const t = 7 * s; // Segmentstärke
	const gap = 8 * s; // Abstand zwischen Ziffern
	const cw = 12 * s; // Breite eines Doppelpunkts

	const widths = [...time].map((c) => (c === ":" ? cw : dw));
	const total = widths.reduce((a, b) => a + b, 0) + gap * (time.length - 1);
	let x = W / 2 - total / 2;
	const y = cy - dh / 2;

	let out = "";
	[...time].forEach((c, i) => {
		out += c === ":" ? segmentColon(x, y, cw, dh, t, color) : segmentDigit(x, y, dw, dh, t, SEGMENTS[c] ?? "", color);
		x += widths[i]! + gap;
	});
	// Gerade, nicht kursiv (kantige Linie der Smaragd-Vorgabe).
	return out;
}

function segmentDigit(x: number, y: number, w: number, h: number, t: number, on: string, color: string): string {
	const k = t / 2;
	const g = t * 0.18; // Fuge zwischen den Segmenten
	const hor = (x0: number, x1: number, yy: number) =>
		[[x0, yy], [x0 + k, yy - k], [x1 - k, yy - k], [x1, yy], [x1 - k, yy + k], [x0 + k, yy + k]];
	const ver = (xx: number, y0: number, y1: number) =>
		[[xx, y0], [xx + k, y0 + k], [xx + k, y1 - k], [xx, y1], [xx - k, y1 - k], [xx - k, y0 + k]];
	const L = x + k;
	const R = x + w - k;
	const T = y + k;
	const M = y + h / 2;
	const B = y + h - k;
	const segs: Record<string, number[][]> = {
		a: hor(L + g, R - g, T),
		b: ver(R, T + g, M - g),
		c: ver(R, M + g, B - g),
		d: hor(L + g, R - g, B),
		e: ver(L, M + g, B - g),
		f: ver(L, T + g, M - g),
		g: hor(L + g, R - g, M),
	};
	return Object.entries(segs)
		.map(([name, pts]) => {
			const lit = on.includes(name);
			const points = pts.map(([px, py]) => `${px!.toFixed(1)},${py!.toFixed(1)}`).join(" ");
			// Ausgeschaltete Segmente schwach sichtbar lassen.
			return `<polygon points="${points}" fill="${color}" fill-opacity="${lit ? 1 : 0.08}"/>`;
		})
		.join("");
}

function segmentColon(x: number, y: number, w: number, h: number, t: number, color: string): string {
	const cx = x + w / 2 - t / 2;
	return [0.3, 0.7].map((f) => `<rect x="${cx}" y="${y + h * f - t / 2}" width="${t}" height="${t}" fill="${color}"/>`).join("");
}

// ---- Punktmatrix --------------------------------------------------------------------------------

/** 5 × 7-Raster je Ziffer, Zeile für Zeile. */
const GLYPHS: Record<string, string[]> = {
	"0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
	"1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
	"2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
	"3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
	"4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
	"5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
	"6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
	"7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
	"8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
	"9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
	":": ["0", "0", "1", "0", "1", "0", "0"],
};

function dotTime(time: string, cy: number, color: string): string {
	const glyphs = [...time].map((c) => GLYPHS[c] ?? GLYPHS["0"]!);
	const cols = glyphs.reduce((n, g) => n + g[0]!.length, 0) + (glyphs.length - 1);
	const p = Math.min(6.4, 176 / cols); // Rasterabstand
	const r = p * 0.4;
	let x = W / 2 - (cols * p) / 2 + p / 2;
	const y0 = cy - 3 * p;

	let on = "";
	let off = "";
	for (const g of glyphs) {
		const width = g[0]!.length;
		g.forEach((row, ry) => {
			[...row].forEach((bit, rx) => {
				const dot = `<circle cx="${(x + rx * p).toFixed(1)}" cy="${(y0 + ry * p).toFixed(1)}" r="${r.toFixed(2)}"/>`;
				if (bit === "1") on += dot;
				else off += dot;
			});
		});
		x += (width + 1) * p;
	}
	// Ausgeschaltete Punkte schwach sichtbar lassen.
	return `<g fill="${color}" fill-opacity="0.09">${off}</g><g fill="${color}">${on}</g>`;
}
