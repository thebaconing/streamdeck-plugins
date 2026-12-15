/**
 * Symbole als SVG-Fragmente (Koordinatensystem 48 × 48) und Farben (Palette aus streamdeck-lautstaerke).
 * Ohne Imports, damit scripts/make-icons.ts sie direkt mit Node laden kann.
 */
export const COLORS = {
	bg: "#16181d",
	text: "#f2f2f2",
	accent: "#4aa3ff",
};

/** Zwei gestapelte Fenster, darunter ein Pfeil nach unten auf die Taskleiste. */
export function minimizeWindows(color: string = COLORS.text, accent: string = color): string {
	const line = `fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`;
	// Hinteres Fenster nur mit den sichtbaren Kanten, damit das Icon ohne Füllung auskommt.
	const back = `<path d="M16 9V7a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-5" stroke="${color}" ${line}/>`;
	const front =
		`<rect x="8" y="9" width="26" height="18" rx="3" stroke="${color}" ${line}/>` +
		`<line x1="8" y1="14.5" x2="34" y2="14.5" stroke="${color}" stroke-width="3"/>`;
	const arrow = `<path d="M24 26v9m-5-5 5 5 5-5" stroke="${accent}" ${line}/>`;
	const bar = `<line x1="9" y1="42" x2="39" y2="42" stroke="${accent}" stroke-width="3.5" stroke-linecap="round"/>`;
	return back + front + arrow + bar;
}
