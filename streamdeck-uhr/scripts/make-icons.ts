// Erzeugt die Plugin-Icons (SVG); Ansatz aus streamdeck-fenster/streamdeck-wetter übernommen.
// PNGs für den Marketplace danach mit scripts/svg-to-png.ps1.
import { mkdirSync, writeFileSync } from "node:fs";
import { COLORS } from "../src/render.ts";

const dir = "com.thebaconing.uhr.sdPlugin/imgs";
const svg = (size: number, inner: string, bg = "") =>
	`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">${bg}${inner}</svg>`;
const bg = `<rect width="48" height="48" rx="8" fill="${COLORS.bg}"/>`;

/** Ziffernblatt mit Zeigern auf 10:10, darunter ein Kalenderstreifen. */
function clock(color: string, accent = color): string {
	const line = `fill="none" stroke-linecap="round" stroke-linejoin="round"`;
	return (
		`<circle cx="24" cy="22" r="16" stroke="${color}" stroke-width="3" ${line}/>` +
		`<path d="M24 22 L17 15 M24 22 L32 17" stroke="${accent}" stroke-width="3" ${line}/>` +
		`<circle cx="24" cy="22" r="2" fill="${accent}"/>` +
		`<line x1="12" y1="44" x2="36" y2="44" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`
	);
}

for (const d of ["actions/uhr", "plugin"]) mkdirSync(`${dir}/${d}`, { recursive: true });

// Listen-Icons: einfarbig weiß, wie von Elgato empfohlen.
writeFileSync(`${dir}/actions/uhr/icon.svg`, svg(20, clock("#ffffff")));
writeFileSync(`${dir}/plugin/category-icon.svg`, svg(28, clock("#ffffff")));

// Regler-/Marketplace-Icons: farbig auf dunklem Grund.
const colored = `<g transform="translate(5 5) scale(${38 / 48})">${clock(COLORS.text, COLORS.accent)}</g>`;
writeFileSync(`${dir}/actions/uhr/dial.svg`, svg(144, colored, bg));
writeFileSync(`${dir}/plugin/marketplace.svg`, svg(288, colored, bg));
console.log("Icons geschrieben");
