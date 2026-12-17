/**
 * Symbole als SVG-Fragmente (Koordinatensystem 48 × 48, skaliert auf size) und Farben (Smaragd-Designvorgabe v0.3, Dark).
 * Ohne Imports, damit scripts/make-icons.ts sie direkt mit Node laden kann.
 */
export const COLORS = {
	bg: "#10140B",
	text: "#EDE6D6",
	dim: "#C5C8B5",
	faint: "#44483A",
	track: "#31382A",
	/** Ausgabe in primary, Eingabe in Messing (tertiary) */
	output: "#A6CF6B",
	input: "#E2BE6A",
	muted: "#FFB4AB",
	mutedBar: "#8F9281",
};

/** Lautsprecher; level 0–3 = Anzahl Schallwellen, muted zeichnet ein rotes Kreuz statt Wellen. */
export function speaker(x: number, y: number, size: number, opts: { level?: number; muted?: boolean; color?: string } = {}): string {
	const color = opts.color ?? COLORS.text;
	const body = `<path d="M5 18h9l11-9v30l-11-9H5z" fill="${color}" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
	const stroke = `fill="none" stroke-width="3.5" stroke-linecap="round"`;
	let extra: string;
	if (opts.muted) {
		extra = `<g stroke="${COLORS.muted}" stroke-width="4" stroke-linecap="round"><line x1="32" y1="17" x2="44" y2="31"/><line x1="44" y1="17" x2="32" y2="31"/></g>`;
	} else {
		const waves = [
			`<path d="M30.5 19a7 7 0 0 1 0 10" ${stroke}/>`,
			`<path d="M35 14a13 13 0 0 1 0 20" ${stroke}/>`,
			`<path d="M39.5 9.5a19 19 0 0 1 0 29" ${stroke}/>`,
		];
		extra = `<g stroke="${color}">${waves.slice(0, opts.level ?? 3).join("")}</g>`;
	}
	return `<g transform="translate(${x} ${y}) scale(${size / 48})">${body}${extra}</g>`;
}

/** Mikrofon; muted streicht es rot durch. */
export function mic(x: number, y: number, size: number, opts: { muted?: boolean; color?: string } = {}): string {
	const color = opts.color ?? COLORS.text;
	const body =
		`<rect x="17" y="5" width="14" height="25" rx="7" fill="${color}"/>` +
		`<g fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round"><path d="M10 23a14 14 0 0 0 28 0"/><line x1="24" y1="37" x2="24" y2="43"/><line x1="16" y1="43" x2="32" y2="43"/></g>`;
	const slash = opts.muted
		? `<line x1="9" y1="7" x2="39" y2="41" stroke="${COLORS.bg}" stroke-width="7" stroke-linecap="round"/><line x1="9" y1="7" x2="39" y2="41" stroke="${COLORS.muted}" stroke-width="4" stroke-linecap="round"/>`
		: "";
	return `<g transform="translate(${x} ${y}) scale(${size / 48})">${body}${slash}</g>`;
}

/** Zwei Pfeile (Wechsel-Symbol), weiß bzw. in color. */
export function swapArrows(color = "#ffffff"): string {
	return `<g fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M30 12h14M39 7l5 5-5 5"/><path d="M44 36H30M35 31l-5 5 5 5"/></g>`;
}
