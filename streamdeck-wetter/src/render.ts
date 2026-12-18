/**
 * Zeichnet die Ansichten für den Touchstreifen (200 × 100 px) als SVG.
 */
import { icon, shovel } from "./icons.js";
import { describeCode, type WeatherData } from "./weather.js";

export const PAGE_COUNT = 2;
const W = 200;
const H = 100;
// Smaragd-Schriften (Text, Überschriften, Zahlen); dahinter Windows-Schriften, falls sie nicht installiert sind.
const FONT = "Public Sans, Segoe UI, Arial, sans-serif";
const HEAD = "Chakra Petch, Bahnschrift, Segoe UI, sans-serif";
const MONO = "Space Mono, Consolas, monospace"; // für Mengen (cm); Temperaturen stehen in HEAD, die Mono-Sperrung reißt „8° / 3°“ auseinander

/** Smaragd-Designvorgabe v0.3, Dark. Warnflächen in error-container bzw. tertiary-container. */
export const COLORS = {
	bg: "#10140B",
	text: "#EDE6D6",
	dim: "#C5C8B5",
	line: "#44483A",
	dot: "#8F9281",
	warn: "#93000A",
	maybe: "#5A4300",
	ok: "#A6CF6B",
	error: "#FFB4AB",
};

export function toDataUrl(svg: string): string {
	return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

function esc(s: string): string {
	return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
}

function deg(n: number): string {
	return `${Math.round(n)}°`;
}

function num(n: number): string {
	return n.toLocaleString("de-DE", { maximumFractionDigits: 1 });
}

function text(x: number, y: number, s: string, size: number, opts: { fill?: string; weight?: number; anchor?: string; family?: string } = {}) {
	return `<text x="${x}" y="${y}" font-family="${opts.family ?? FONT}" font-size="${size}" font-weight="${opts.weight ?? 400}" fill="${opts.fill ?? COLORS.text}" text-anchor="${opts.anchor ?? "start"}">${esc(s)}</text>`;
}

function frame(body: string, opts: { bg?: string; page?: number } = {}): string {
	// Seitenmarken oben rechts, kantig
	const dots =
		opts.page === undefined
			? ""
			: Array.from({ length: PAGE_COUNT }, (_, i) => {
					const x = W - 14 + (i - (PAGE_COUNT - 1) / 2) * 8;
					return `<rect x="${x - 2}" y="7" width="4" height="4" fill="${i === opts.page ? COLORS.text : COLORS.dot}"/>`;
				}).join("");
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${opts.bg ?? COLORS.bg}"/>${body}${dots}</svg>`;
}

function levelColor(d: WeatherData): string | null {
	return d.snow.level === "warn" ? COLORS.warn : d.snow.level === "maybe" ? COLORS.maybe : null;
}

/** Zahlen als Ziele für das Radar-Lauflicht markieren (siehe lauflicht.ts). */
const ziel = (svg: string) => `<!--ziel-->${svg}<!--/ziel-->`;

export function renderPage(d: WeatherData, page: number): string {
	return page === 1 ? renderDetail(d) : renderOverview(d);
}

/** Übersicht: links jetzt, rechts morgen als Symbol (mit Schaufel, wenn geräumt werden muss). */
function renderOverview(d: WeatherData): string {
	const c = d.current;
	const now = describeCode(c.code);
	const tom = describeCode(d.tomorrow.code);
	const warnColor = levelColor(d);
	const heading = warnColor && d.snow.label === "heute früh" ? "Heute früh" : "Morgen";

	const left =
		text(8, 17, clip(d.location, 15), 12, { fill: COLORS.dim, family: HEAD }) +
		icon(now.icon, 4, 26, 44, undefined, !c.isDay) +
		ziel(text(114, 62, deg(c.temp), 32, { weight: 700, anchor: "end", family: HEAD })) +
		ziel(text(8, 88, `gefühlt ${deg(c.feels)}`, 11, { fill: COLORS.dim }));

	const right = warnColor
		? `<rect x="122" y="18" width="74" height="78" rx="2" fill="${warnColor}"/>` +
			text(126, 15, heading, 12, { fill: COLORS.dim, weight: 600, family: HEAD }) +
			icon(tom.icon, 124, 20, 28) +
			shovel(146, 18, 50) +
			ziel(text(159, 76, `${deg(d.tomorrow.max)} / ${deg(d.tomorrow.min)}`, 11, { anchor: "middle", fill: COLORS.text, family: HEAD })) +
			ziel(text(159, 91, `${num(d.snow.totalCm)} cm`, 13, { anchor: "middle", weight: 700, fill: COLORS.text, family: MONO }))
		: text(126, 15, heading, 12, { fill: COLORS.dim, weight: 600, family: HEAD }) +
			icon(tom.icon, 136, 24, 46) +
			ziel(text(159, 88, `${deg(d.tomorrow.max)} / ${deg(d.tomorrow.min)}`, 14, { anchor: "middle", weight: 700, family: HEAD }));

	const divider = `<line x1="120" y1="6" x2="120" y2="94" stroke="${COLORS.line}" stroke-width="1"/>`;
	return frame(left + divider + right, { page: 0 });
}

/** Detail morgen: Temperaturen, Wetter, Niederschlag, Wind und das Schnee-Urteil. */
function renderDetail(d: WeatherData): string {
	const t = d.tomorrow;
	const s = d.snow;
	const desc = describeCode(t.code);
	const warnColor = levelColor(d);
	const fg = warnColor ? COLORS.text : COLORS.dim;

	const title =
		s.level === "warn"
			? `Räumen ${s.label}!`
			: s.level === "maybe"
				? `Evtl. räumen ${s.label}`
				: "Morgen";
	const titleX = warnColor ? 30 : 8;

	const snowLine =
		s.totalCm > 0
			? `Neuschnee ${num(s.totalCm)} cm bis ${s.until}${s.peakHour ? ` · max ${s.peakHour}` : ""}`
			: `Kein Neuschnee bis ${s.until}`;

	const body =
		(warnColor ? shovel(2, 0, 26) : "") +
		text(titleX, 18, title, s.level === "maybe" ? 12 : 13, { weight: 700, fill: warnColor ? COLORS.text : COLORS.dim, family: HEAD }) +
		icon(desc.icon, 4, 24, 46) +
		ziel(text(196, 50, `${deg(t.max)} / ${deg(t.min)}`, 26, { weight: 700, anchor: "end", family: HEAD })) +
		text(196, 67, desc.text, 12, { anchor: "end" }) +
		ziel(text(8, 82, `Regen ${Math.round(t.precipProb)}% · ${num(t.precipMm)} mm · Wind ${Math.round(t.windMax)} km/h`, 10, { fill: fg })) +
		text(8, 95, snowLine, 9.5, { fill: warnColor ? COLORS.text : s.totalCm > 0 ? COLORS.text : COLORS.ok, weight: warnColor ? 700 : 400 });

	return frame(body, { bg: warnColor ?? undefined, page: 1 });
}

export function renderMessage(title: string, message: string, error = false): string {
	return frame(
		text(8, 17, title, 12, { fill: COLORS.dim, weight: 600, family: HEAD }) +
			icon("cloud", 6, 30, 40) +
			wrap(message, 22)
				.slice(0, 3)
				.map((line, i) => text(56, 50 + i * 15, line, 12, { fill: error ? COLORS.error : COLORS.text }))
				.join(""),
	);
}

function clip(s: string, max: number): string {
	return s.length > max ? `${s.slice(0, max - 1)}…` : s;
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
