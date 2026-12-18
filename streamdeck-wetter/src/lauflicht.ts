/**
 * Lauflicht über den ganzen Touchstreifen des Stream Deck +: ein Effekt (Funke, EKG oder Radar) wandert von links
 * nach rechts über alle vier Regler (4 × 200 px), egal aus welchem Plugin sie stammen.
 *
 * Die Plugins laufen als getrennte Prozesse und reden nicht miteinander. Gleichlauf entsteht über die Systemuhr:
 * Jeder Regler berechnet die Position des Effekts aus Date.now() und zeichnet nur den Ausschnitt seiner Position
 * (Einstellung „Position“ 1–4, sonst die Spalte am Gerät aus action.coordinates.column).
 *
 * Jeder Durchlauf spielt ein zufälliges Muster (Art, Farbe, Tempo, Form). Der Zufall hängt nur an der Nummer des
 * Durchlaufs (Date.now() / Abstand), daher wählen alle Regler in allen Prozessen dasselbe Muster.
 *
 * Flex: Funken sprühen wie beim Trennschleifen von links unten in Bögen nach rechts über den Streifen.
 * Schuss: Mündungsfeuer am linken Rand, die Kugel fliegt in Zeitlupe nach rechts und schießt Löcher in die markierten Zahlen.
 * Radar: Zahlen, die ein Renderer mit <!--ziel-->…<!--/ziel--> markiert (Uhrzeit, Prozent, Temperaturen), leuchten als
 * Ziele auf, sobald der Strahl sie überstreicht, und verglimmen dahinter. Ohne Ziele blinken zufällige Punkte.
 *
 * Diese Datei ist in streamdeck-lautstaerke, streamdeck-uhr und streamdeck-wetter identisch – Änderungen in alle drei kopieren.
 * Ohne Imports, damit Skripte sie direkt mit Node laden können.
 */
export type Effect = "aus" | "zufall" | "funke" | "ekg" | "radar" | "flex" | "schuss";
type Kind = "funke" | "ekg" | "radar" | "flex" | "schuss";

const SLOT = 200; // Breite eines Reglers
export const SLOTS = 4; // Regler in der Reihe
const STRIP = SLOTS * SLOT; // ganzer Touchstreifen
/** Abstand zweier Durchläufe (Einstellung „Häufigkeit“); muss bei allen Reglern gleich sein. */
const PERIODS = [5, 10, 15, 30, 60];
const DEFAULT_PERIOD = 10_000;
/** Zeit zwischen zwei Bildern, solange der Effekt im eigenen Ausschnitt ist. */
export const FRAME_MS = 40;

/** Einstellungswert → Effekt; ohne Einstellung wird jedes Mal zufällig gewählt. */
export function parseEffect(v: unknown): Effect {
	return v === "aus" || v === "funke" || v === "ekg" || v === "radar" || v === "flex" || v === "schuss" ? v : "zufall";
}

/** Einstellung „Häufigkeit“ (Sekunden) → Abstand in ms; Standard alle 10 s. */
export function parseInterval(v: unknown): number {
	const n = Number(v);
	return PERIODS.includes(n) ? n * 1000 : DEFAULT_PERIOD;
}

/** Einstellung „Position“ (1–4) → Spalte 0–3; ohne Einstellung die Spalte am Gerät. */
export function columnOf(position: unknown, auto: number): number {
	const n = Number(position);
	return Number.isInteger(n) && n >= 1 && n <= SLOTS ? n - 1 : auto;
}

// ---- Muster -------------------------------------------------------------------------------------

type Run = {
	kind: Kind;
	color: string;
	core: string;
	/** px je ms */
	speed: number;
	/** Länge des Schweifs hinter dem Kopf */
	tail: number;
	/** Funke: Höhe der Bahn (oben/unten), EKG: Grundlinie; Flex: höchster Bogen in px */
	y: number;
	/** EKG: Abstand zweier Herzschläge, Höhe der Zacke; Radar: Anzahl Ziele je Regler */
	beat: number;
	amp: number;
	blips: number;
	/** Doppel-Funke bzw. Doppelstrahl dicht hintereinander */
	twin: boolean;
	/** Flex: so lange sprühen Funken (ms), alle wie viele ms ein Funke, steilster Abflugwinkel in Grad */
	emit: number;
	every: number;
	angle: number;
};

// Farben der Smaragd-Designvorgabe v0.3 und der Uhr-Akzente
const PALETTE = ["#A6CF6B", "#E2BE6A", "#2EE6D6", "#4AA3FF", "#B58CFF", "#FFA53D", "#FF5A5A"];

/** Muster für Durchlauf sweep; bei fest gewähltem Effekt variieren nur Farbe, Tempo und Form. */
function runFor(effect: Exclude<Effect, "aus">, sweep: number): Run {
	const r = (i: number) => rnd(sweep * 17.31 + i);
	const kinds: Kind[] = ["funke", "ekg", "radar", "flex", "schuss"];
	const kind = effect === "zufall" ? kinds[Math.floor(r(0) * kinds.length)]! : effect;
	const color = PALETTE[Math.floor(r(1) * PALETTE.length)]!;
	const base = { kind, color, core: lighten(color, 0.8), speed: 0.26 + r(2) * 0.26, twin: r(3) < 0.25, emit: 0, every: 0, angle: 0 };
	if (kind === "schuss") {
		// Kugel in Zeitlupe; Flughöhe so, dass sie meist durch die Zahlen geht.
		return { ...base, speed: 0.17 + r(2) * 0.07, twin: false, tail: 0, y: 42 + r(5) * 18, beat: 0, amp: 0, blips: 0 };
	}
	if (kind === "flex") {
		// Funken glühen immer heiß (gelb-weiß → orange → rot), daher ohne Farbe aus der Palette.
		return { ...base, color: "#FF8A2A", core: "#FFF3C4", twin: false, tail: 0, beat: 0, amp: 0, blips: 0,
			emit: 1200 + r(4) * 1200, every: 11 + r(5) * 8, y: 60 + r(6) * 30, angle: 20 + r(7) * 16 };
	}
	if (kind === "funke") return { ...base, tail: 110 + r(4) * 120, y: r(5) < 0.6 ? 2 : 98, beat: 0, amp: 0, blips: 0 };
	if (kind === "ekg") return { ...base, twin: false, tail: 220 + r(4) * 140, y: 45 + r(5) * 20, beat: 140 + r(6) * 110, amp: 26 + r(7) * 20, blips: 0 };
	return { ...base, tail: 90 + r(4) * 140, y: 0, beat: 0, amp: 0, blips: 1 + Math.floor(r(6) * 5) };
}

/**
 * Effekt-Fragment für den Ausschnitt der Spalte column, oder "" wenn dort gerade nichts zu sehen ist.
 * base = Grundbild des Reglers; daraus holt das Radar die markierten Zahlen. period = Abstand der Durchläufe in ms.
 */
export function overlay(effect: Effect, column: number, now: number, base = "", period = DEFAULT_PERIOD): string {
	if (effect === "aus") return "";
	const sweep = Math.floor(now / period);
	const t = now % period;
	const run = runFor(effect, sweep);
	if (run.kind === "schuss") return shot(run, t, column * SLOT, sweep, base, period);
	if (run.kind === "flex") {
		run.emit = Math.min(run.emit, period - 1500); // bei kurzem Abstand kürzer sprühen, damit alles landet
		return flex(run, t, column * SLOT, sweep);
	}
	const back = run.tail + (run.twin ? TWIN_GAP : 0);
	// Bei kurzem Abstand schneller laufen, damit der Durchlauf vor dem nächsten fertig ist.
	const speed = Math.max(run.speed, (STRIP + 40 + back) / (period - 300));
	const g = -20 + t * speed; // Kopf in Streifen-Koordinaten
	if (g - back > STRIP + 20) return ""; // Pause bis zum nächsten Durchlauf
	const off = column * SLOT;
	const x = g - off; // Kopf in Koordinaten dieses Reglers
	if (x < -20 || x - back > SLOT + 20) return "";
	if (run.kind === "ekg") return ekg(run, g, off);
	if (run.kind === "funke") return spark(run, g, off, "a") + (run.twin ? spark(run, g - TWIN_GAP, off, "b") : "");
	return radar(run, g, off, sweep, "a", base) + (run.twin ? radar(run, g - TWIN_GAP, off, sweep, "b", "") : "");
}

const TWIN_GAP = 46;

/** Hängt das Fragment ans Ende des SVG (über alle Inhalte). */
export function withOverlay(svg: string, fragment: string): string {
	return fragment ? svg.replace(/<\/svg>\s*$/, `${fragment}</svg>`) : svg;
}

// ---- Funke: glühender Punkt an der Ober- oder Unterkante mit Schweif und Funkenregen -------------

function spark(run: Run, g: number, off: number, id: string): string {
	const x = g - off;
	const { y, tail, color, core } = run;
	const dir = y < 50 ? 1 : -1; // oben fallen die Funken, unten steigen sie auf
	let parts = "";
	// Funken entstehen alle 9 px (in Streifen-Koordinaten, damit sie über Reglergrenzen hinweg stimmen).
	const STEP = 9;
	const LIFE = 110;
	for (let e = Math.floor(g / STEP) * STEP; e > g - LIFE; e -= STEP) {
		const d = g - e; // seit der Entstehung zurückgelegter Weg des Kopfes
		const r1 = rnd(e);
		const r2 = rnd(e + 0.5);
		const px = e - off - d * (0.08 + 0.12 * r2);
		const py = y + dir * (d * (0.12 + 0.25 * r1) + d * d * 0.0028);
		if (px < -4 || px > SLOT + 4 || py > 100 || py < 0) continue;
		const a = (1 - d / LIFE) * (0.55 + 0.45 * r2);
		parts += `<circle cx="${f(px)}" cy="${f(py)}" r="${f(0.7 + r1 * 0.8)}" fill="${r1 > 0.6 ? core : color}" opacity="${f(a)}"/>`;
	}
	return (
		`<defs>${fade(`lf-t${id}`, x - tail, x, color, 0.95)}${glow(`lf-g${id}`, core, color)}</defs>` +
		`<line x1="${f(x - tail)}" y1="${y}" x2="${f(x)}" y2="${y}" stroke="url(#lf-t${id})" stroke-width="2"/>` +
		parts +
		`<circle cx="${f(x)}" cy="${y}" r="11" fill="url(#lf-g${id})"/>` +
		`<circle cx="${f(x)}" cy="${y}" r="2" fill="${core}"/>`
	);
}

// ---- Flex: Funkenflug wie beim Trennschleifen, von links unten in flachen Bögen nach rechts ------

const GRAVITY = 0.0005; // px je ms²
const FLEX_FROM = { x: -45, y: 99 }; // Austrittsstelle links unten, außerhalb des Streifens
const FLEX_GLOW_X = -12; // Lichtschein der Schleifstelle am linken Rand
const STREAK_MS = 15; // Länge der Leuchtspur als Flugzeit

function flex(run: Run, t: number, off: number, sweep: number): string {
	let out = "";
	const count = Math.floor(Math.min(t, run.emit) / run.every);
	for (let i = 0; i <= count; i++) {
		const seed = sweep * 1009 + i * 1.37;
		const t0 = (i + rnd(seed)) * run.every;
		const age = t - t0;
		if (age <= 0) continue;
		// Bogen aus Abflugwinkel und Scheitelhöhe; flache Winkel fliegen schnell und weit.
		const a = ((7 + rnd(seed + 0.1) * (run.angle - 7)) * Math.PI) / 180;
		const peak = 20 + rnd(seed + 0.2) * (run.y - 20);
		const vy = Math.sqrt(2 * GRAVITY * peak);
		const vx = vy / Math.tan(a);
		const pos = (tt: number) => [FLEX_FROM.x + vx * tt, FLEX_FROM.y - vy * tt + (GRAVITY * tt * tt) / 2] as const;
		const [x1, y1] = pos(age);
		if (y1 > 104 || x1 > STRIP + 10) continue; // gelandet oder rechts hinaus
		const [x0, y0] = pos(Math.max(0, age - STREAK_MS));
		if (Math.max(x0, x1) < off - 4 || Math.min(x0, x1) > off + SLOT + 4) continue; // nicht in diesem Regler
		// Abkühlen über die Flugzeit: weiß-gelb → orange → rot, zum Schluss ausblenden.
		const life = (2 * vy) / GRAVITY;
		const k = Math.min(1, age / life);
		const color = k < 0.25 ? run.core : k < 0.6 ? "#FFC247" : k < 0.85 ? run.color : "#E5432A";
		const op = k < 0.8 ? 1 : Math.max(0.15, 1 - (k - 0.8) * 3);
		const w = 0.8 + rnd(seed + 0.3) * 1.1;
		out += `<line x1="${f(x0 - off)}" y1="${f(y0)}" x2="${f(x1 - off)}" y2="${f(y1)}" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="round" opacity="${f(op)}"/>`;
	}
	// Glutpunkt an der Austrittsstelle, flackernd, solange gesprüht wird.
	if (off === 0 && t < run.emit) {
		const flick = 0.7 + 0.3 * rnd(Math.floor(t / FRAME_MS) + sweep);
		out =
			`<defs>${glow("lf-g", run.core, run.color)}</defs>` +
			`<circle cx="${FLEX_GLOW_X}" cy="${FLEX_FROM.y}" r="${f(22 * flick)}" fill="url(#lf-g)"/>` +
			out;
	}
	return out;
}

// ---- Schuss: Mündungsfeuer am linken Rand (Lauf unsichtbar), Kugel in Zeitlupe, Einschusslöcher in den Zahlen ----

const MUZZLE_X = 0; // Mündung genau am linken Rand, der Lauf liegt außerhalb
const FIRE_AT = 300; // ms nach Beginn des Durchlaufs
const HOLE_KEEP = 2500; // so lange bleiben die Löcher, nachdem die Kugel rechts hinaus ist
const BULLET = "#C8843C";
const BULLET_LIGHT = "#F2C27A";

/** Rechtecke (x0, y0, x1, y1) der markierten Zahlen, grob aus Text- bzw. Formangaben geschätzt. */
function targetBoxes(base: string): [number, number, number, number][] {
	const boxes: [number, number, number, number][] = [];
	for (const m of base.matchAll(ZIEL)) {
		const frag = m[1]!;
		const tx = /<text ([^>]*)>([^<]*)<\/text>/.exec(frag);
		if (tx) {
			const attr = (n: string) => Number(new RegExp(`${n}="([-\\d.]+)"`).exec(tx[1]!)?.[1] ?? 0);
			const size = attr("font-size");
			const w = tx[2]!.length * size * 0.58;
			const x = attr("x");
			const anchor = /text-anchor="(\w+)"/.exec(tx[1]!)?.[1];
			const x0 = anchor === "end" ? x - w : anchor === "middle" ? x - w / 2 : x;
			boxes.push([x0, attr("y") - size * 0.72, x0 + w, attr("y")]);
			continue;
		}
		// Formen (Siebensegment, Punktmatrix): alle Koordinaten einsammeln.
		const xs: number[] = [];
		const ys: number[] = [];
		for (const p of frag.matchAll(/points="([^"]+)"/g)) {
			for (const pair of p[1]!.trim().split(/\s+/)) {
				const [a, b] = pair.split(",").map(Number);
				xs.push(a!);
				ys.push(b!);
			}
		}
		for (const c of frag.matchAll(/cx="([-\d.]+)" cy="([-\d.]+)"/g)) {
			xs.push(Number(c[1]));
			ys.push(Number(c[2]));
		}
		if (xs.length) boxes.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
	}
	return boxes;
}

function shot(run: Run, t: number, off: number, sweep: number, base: string, period: number): string {
	const y = run.y; // Flughöhe der Kugel
	const speed = Math.max(run.speed, (STRIP + 40 - MUZZLE_X) / (period - FIRE_AT - HOLE_KEEP - 400));
	const fly = t - FIRE_AT;
	const bx = MUZZLE_X + Math.max(0, fly) * speed; // Spitze der Kugel in Streifen-Koordinaten
	const outAt = FIRE_AT + (STRIP + 30 - MUZZLE_X) / speed; // Kugel rechts hinaus
	if (t > outAt + HOLE_KEEP) return "";
	let out = "";

	// Einschüsse: wo die Flugbahn eine Zahl dieses Reglers kreuzt, ein oder zwei Löcher.
	const fadeHoles = t > outAt + HOLE_KEEP - 700 ? (outAt + HOLE_KEEP - t) / 700 : 1;
	targetBoxes(base).forEach(([x0, y0, x1, y1], i) => {
		if (y < y0 + 2 || y > y1 - 2) return;
		const n = 1 + (rnd(sweep * 13 + off + i) > 0.5 ? 1 : 0);
		for (let j = 0; j < n; j++) {
			const seed = sweep * 7.7 + off * 0.31 + i * 3.1 + j;
			const hx = x0 + (0.15 + 0.7 * ((j + rnd(seed)) / n)) * (x1 - x0);
			const age = bx - (hx + off); // px, seit die Kugel hier durch ist
			if (age < 0 || fly < 0) continue;
			out += hole(hx, y + (rnd(seed + 0.4) - 0.5) * 3, age / speed, seed, fadeHoles);
		}
	});

	// Mündungsfeuer und Rauch nur am ersten Regler.
	if (off === 0 && t < FIRE_AT + 2200) {
		out += smoke(fly, y) + (fly >= 0 ? flame(fly, y) : "");
	}

	// Kugel mit Machkegel und Luftschliere
	const x = bx - off;
	if (fly >= 0 && t < outAt && x > -30 && x < SLOT + 60) {
		out +=
			`<defs>${fade("lf-t", x - 120, x - 14, "#EDE6D6", 0.35)}</defs>` +
			`<line x1="${f(x - 120)}" y1="${f(y - 0.5)}" x2="${f(x - 14)}" y2="${f(y - 0.5)}" stroke="url(#lf-t)" stroke-width="1"/>` +
			`<line x1="${f(x - 100)}" y1="${f(y + 2.5)}" x2="${f(x - 14)}" y2="${f(y + 2.5)}" stroke="url(#lf-t)" stroke-width="0.7"/>` +
			`<path d="M${f(x - 40)} ${f(y - 22)} Q${f(x - 10)} ${f(y - 6)} ${f(x + 1)} ${f(y)} Q${f(x - 10)} ${f(y + 6)} ${f(x - 40)} ${f(y + 22)}" fill="none" stroke="#EDE6D6" stroke-width="0.8" opacity="0.28"/>` +
			`<path d="M${f(x - 17)} ${f(y - 3.4)} H${f(x - 6)} Q${f(x + 2)} ${f(y - 3.4)} ${f(x + 2)} ${f(y)} Q${f(x + 2)} ${f(y + 3.4)} ${f(x - 6)} ${f(y + 3.4)} H${f(x - 17)} Z" fill="${BULLET}"/>` +
			`<path d="M${f(x - 16)} ${f(y - 2)} H${f(x - 5)}" stroke="${BULLET_LIGHT}" stroke-width="1.1" stroke-linecap="round"/>` +
			`<rect x="${f(x - 17)}" y="${f(y - 3.4)}" width="2" height="6.8" fill="#8A5A2A"/>`;
	}
	return out;
}

/** Mündungsfeuer: Flammenstern, der sich vor der Mündung ausbreitet und verlischt. */
function flame(fly: number, y: number): string {
	const k = fly / 900;
	if (k >= 1) return "";
	const grow = Math.sqrt(k);
	const op = k < 0.15 ? 1 : 1 - (k - 0.15) / 0.85;
	const spikes = (len: number, width: number) => {
		const pts: string[] = [];
		const N = 9;
		for (let i = 0; i < N * 2; i++) {
			const a = (i / (N * 2)) * Math.PI * 2;
			const forward = 0.45 + 0.55 * Math.max(0, Math.cos(a)) ** 1.5; // nach vorn länger
			const r = (i % 2 === 0 ? len * forward * (0.75 + 0.25 * rnd(i)) : width) * (0.3 + grow);
			pts.push(`${f(MUZZLE_X + 2 + Math.cos(a) * r * 1.4)},${f(y + Math.sin(a) * r * 0.8)}`);
		}
		return pts.join(" ");
	};
	return (
		`<defs>${glow("lf-g", "#FFF6D8", "#FF8A2A")}</defs>` +
		`<circle cx="${f(MUZZLE_X + 14 * grow)}" cy="${f(y)}" r="${f(18 + 40 * grow)}" fill="url(#lf-g)" opacity="${f(op * 0.8)}"/>` +
		`<polygon points="${spikes(42, 9)}" fill="#E5432A" opacity="${f(op * 0.55)}"/>` +
		`<polygon points="${spikes(30, 6)}" fill="#FFA53D" opacity="${f(op * 0.85)}"/>` +
		`<polygon points="${spikes(16, 4)}" fill="#FFF3C4" opacity="${f(op)}"/>`
	);
}

/** Rauchschwaden nach dem Schuss, langsam aufsteigend. */
function smoke(fly: number, y: number): string {
	if (fly < 80) return "";
	let out = "";
	for (let i = 0; i < 6; i++) {
		const age = fly - 80 - i * 60;
		if (age < 0 || age > 1800) continue;
		const k = age / 1800;
		const cx = MUZZLE_X + 6 + i * 9 + k * 30;
		const cy = y - 3 - k * 26 - i * 2;
		out += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(4 + k * 16)}" fill="#8F9281" opacity="${f(0.28 * (1 - k))}"/>`;
	}
	return out;
}

/** Einschussloch mit Rissen; in den ersten ms ein Funke und Splitter. */
function hole(x: number, y: number, ms: number, seed: number, op: number): string {
	let cracks = "";
	for (let i = 0; i < 5; i++) {
		const a = (i / 5 + rnd(seed + i) * 0.15) * Math.PI * 2;
		const l = 7 + rnd(seed + i + 0.5) * 7;
		cracks += `<line x1="${f(x + Math.cos(a) * 4)}" y1="${f(y + Math.sin(a) * 4)}" x2="${f(x + Math.cos(a) * l)}" y2="${f(y + Math.sin(a) * l)}"/>`;
	}
	let burst = "";
	if (ms < 350) {
		const k = ms / 350;
		burst += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(3 + 12 * k)}" fill="none" stroke="#FFC247" stroke-width="${f(2 * (1 - k))}" opacity="${f(1 - k)}"/>`;
		for (let i = 0; i < 6; i++) {
			const a = Math.PI * (0.55 + rnd(seed + i * 2.3) * 0.9); // Splitter fliegen nach hinten weg
			const d = 4 + k * (14 + rnd(seed + i) * 10);
			burst += `<rect x="${f(x + Math.cos(a) * d)}" y="${f(y + Math.sin(a) * d + k * k * 8)}" width="1.6" height="1.6" fill="#EDE6D6" opacity="${f(1 - k)}"/>`;
		}
	}
	return (
		`<g opacity="${f(op)}">` +
		`<g stroke="#C5C8B5" stroke-width="0.9" opacity="0.7">${cracks}</g>` +
		`<circle cx="${f(x)}" cy="${f(y)}" r="4.6" fill="#050604" stroke="#5A5E52" stroke-width="1.4"/>` +
		`<circle cx="${f(x - 1)}" cy="${f(y - 1)}" r="1.6" fill="#1C1F18"/>` +
		`</g>` +
		burst
	);
}

// ---- EKG: Herzschlag-Kurve, die von einem hellen Schreibkopf gezeichnet wird ------------------

// Stützpunkte eines Herzschlags (Lage 0–200 im Schlag, Ausschlag nach oben negativ, Zacke = -42):
// P-Welle, QRS-Zacke, T-Welle; wird auf Schlagabstand und Zackenhöhe des Musters skaliert.
const WAVE: [number, number][] = [
	[0, 0], [70, 0], [75, -3], [80, -5], [85, -3], [90, 0], [102, 0], [106, 5], [112, -42], [118, 15],
	[122, 0], [138, 0], [145, -5], [153, -9], [161, -5], [168, 0], [200, 0],
];

function waveY(run: Run, gx: number): number {
	const u = ((((gx % run.beat) + run.beat) % run.beat) / run.beat) * 200;
	const k = run.amp / 42;
	for (let i = 1; i < WAVE.length; i++) {
		const [u1, y1] = WAVE[i]!;
		if (u <= u1) {
			const [u0, y0] = WAVE[i - 1]!;
			return run.y + (y0 + ((u - u0) / (u1 - u0)) * (y1 - y0)) * k;
		}
	}
	return run.y;
}

function ekg(run: Run, g: number, off: number): string {
	const x = g - off;
	const { tail, beat, color, core } = run;
	// Nur den sichtbaren Teil der Kurve erzeugen: Anfang, alle Stützpunkte dazwischen, Kopf.
	const a = Math.max(g - tail, off - 4);
	const b = Math.min(g, off + SLOT + 4);
	if (b <= a) return "";
	const xs = [a];
	for (let s = Math.floor(a / beat) * beat; s < b; s += beat) {
		for (const [u] of WAVE) {
			const gx = s + (u / 200) * beat;
			if (gx > a && gx < b) xs.push(gx);
		}
	}
	xs.push(b);
	const pts = xs.map((gx) => `${f(gx - off)},${f(waveY(run, gx))}`).join(" ");
	const line = (w: number, op: number) =>
		`<polyline points="${pts}" fill="none" stroke="url(#lf-t)" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" opacity="${op}"/>`;
	const hy = waveY(run, g);
	return (
		`<defs>${fade("lf-t", x - tail, x, color, 1)}${glow("lf-g", core, color)}</defs>` +
		line(6, 0.25) +
		line(2, 1) +
		`<circle cx="${f(x)}" cy="${f(hy)}" r="10" fill="url(#lf-g)"/>` +
		`<circle cx="${f(x)}" cy="${f(hy)}" r="2" fill="${core}"/>`
	);
}

// ---- Radar: senkrechter Abtaststrahl mit Nachleuchten, aufleuchtende Zahlen als Ziele -----------

const ZIEL = /<!--ziel-->([\s\S]*?)<!--\/ziel-->/g;

function radar(run: Run, g: number, off: number, sweep: number, id: string, base: string): string {
	const x = g - off;
	const { tail, color, core } = run;
	const targets = [...base.matchAll(ZIEL)].map((m) => m[1]).join("");
	// Ziele: die markierten Zahlen in kräftiger Effektfarbe, hell direkt hinter dem Strahl, dahinter verglimmend, davor dunkel.
	if (targets) {
		const lit = recolor(targets, "url(#lf-n)");
		const glowLen = tail * 1.8;
		const edge = f(glowLen / (glowLen + 1));
		return (
			`<defs>${fade("lf-ta", x - tail, x, color, 0.32)}` +
			`<linearGradient id="lf-n" gradientUnits="userSpaceOnUse" x1="${f(x - glowLen)}" y1="0" x2="${f(x + 1)}" y2="0">` +
			`<stop offset="0" stop-color="${color}" stop-opacity="0"/><stop offset="${edge}" stop-color="${color}" stop-opacity="1"/>` +
			`<stop offset="${edge}" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>` +
			`<rect x="${f(x - tail)}" y="0" width="${f(tail)}" height="100" fill="url(#lf-ta)"/>` +
			`<g stroke="url(#lf-n)" stroke-width="3" stroke-opacity="0.45" stroke-linejoin="round">${recolor(targets, color, true)}</g>` +
			lit +
			beam(x, color, core)
		);
	}
	// Ohne Zahlen: Punkte an zufälligen, aber in jedem Prozess gleichen Stellen; nur der erste Strahl zeigt sie.
	let blips = "";
	for (let i = 0; id === "a" && i < run.blips; i++) {
		const seed = sweep * 31 + (off / SLOT) * 7 + i;
		const bx = 15 + rnd(seed) * 170;
		const by = 15 + rnd(seed + 0.3) * 70;
		const age = x - bx; // wie weit der Strahl schon vorbei ist
		if (age < 0 || age > tail * 1.4) continue;
		const k = 1 - age / (tail * 1.4);
		blips +=
			`<circle cx="${f(bx)}" cy="${f(by)}" r="${f(2 + age * 0.09)}" fill="none" stroke="${color}" stroke-width="1" opacity="${f(k * 0.8)}"/>` +
			`<circle cx="${f(bx)}" cy="${f(by)}" r="2.2" fill="${core}" opacity="${f(k)}"/>`;
	}
	return (
		`<defs>${fade(`lf-t${id}`, x - tail, x, color, id === "a" ? 0.32 : 0.18)}</defs>` +
		`<rect x="${f(x - tail)}" y="0" width="${f(tail)}" height="100" fill="url(#lf-t${id})"/>` +
		blips +
		beam(x, color, core)
	);
}

/** Senkrechter Strahl mit Lichtsaum. */
function beam(x: number, color: string, core: string): string {
	return (
		`<line x1="${f(x)}" y1="0" x2="${f(x)}" y2="100" stroke="${color}" stroke-width="4" opacity="0.35"/>` +
		`<line x1="${f(x)}" y1="0" x2="${f(x)}" y2="100" stroke="${core}" stroke-width="1.5"/>`
	);
}

/**
 * Kopie der Ziele mit neuer Füllung; halo = nur als Umriss (Füllung aus, Strich vom umgebenden <g>).
 * Schwach gezeichnete Teile (aus-Segmente, aus-Punkte mit fill-opacity) bleiben schwach.
 */
function recolor(svg: string, fill: string, halo = false): string {
	const out = svg.replace(/fill="(?!none)[^"]*"/g, `fill="${halo ? "none" : fill}"`);
	if (!halo) return out;
	// Im Lichtsaum nur leuchtende Teile umranden: schwache Gruppen und Elemente weglassen.
	return out.replace(/<g fill="none" fill-opacity="0\.[^"]*">[\s\S]*?<\/g>/g, "").replace(/<[a-z]+ [^>]*fill-opacity="0\.[^"]*"[^>]*\/>/g, "");
}

// ---- Hilfen -------------------------------------------------------------------------------------

/** Waagrechter Verlauf von unsichtbar (x0) nach voll (x1). */
function fade(id: string, x0: number, x1: number, color: string, opacity: number): string {
	return (
		`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(x0)}" y1="0" x2="${f(x1)}" y2="0">` +
		`<stop offset="0" stop-color="${color}" stop-opacity="0"/><stop offset="1" stop-color="${color}" stop-opacity="${opacity}"/></linearGradient>`
	);
}

/** Runder Lichthof: innen hell, außen ausblendend. */
function glow(id: string, core: string, color: string): string {
	return (
		`<radialGradient id="${id}"><stop offset="0" stop-color="${core}" stop-opacity="0.95"/>` +
		`<stop offset="0.35" stop-color="${color}" stop-opacity="0.6"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`
	);
}

/** Farbe #RRGGBB um k (0–1) Richtung Weiß aufhellen. */
function lighten(hex: string, k: number): string {
	const n = Number.parseInt(hex.slice(1), 16);
	const ch = (s: number) => Math.round(((n >> s) & 255) + (255 - ((n >> s) & 255)) * k);
	return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}

/** Feste Pseudo-Zufallszahl 0–1 zu einem Startwert (in allen Prozessen gleich). */
function rnd(n: number): number {
	const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
	return s - Math.floor(s);
}

const f = (n: number) => (Math.round(n * 10) / 10).toString();

// ---- Takt ---------------------------------------------------------------------------------------

type Animated = { tick(now: number): void };
const animated = new Set<Animated>();
let timer: ReturnType<typeof setInterval> | undefined;

/** Ein gemeinsamer Takt je Plugin für alle Regler mit Lauflicht. */
export function startAnimation(a: Animated): void {
	animated.add(a);
	timer ??= setInterval(() => {
		const now = Date.now();
		for (const item of animated) item.tick(now);
	}, FRAME_MS);
}

export function stopAnimation(a: Animated): void {
	animated.delete(a);
	if (animated.size === 0 && timer) {
		clearInterval(timer);
		timer = undefined;
	}
}
