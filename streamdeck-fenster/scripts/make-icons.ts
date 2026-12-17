// Erzeugt die Plugin-Icons (SVG) aus src/icons.ts (Ansatz aus streamdeck-lautstaerke übernommen).
import { mkdirSync, writeFileSync } from "node:fs";
import { COLORS, minimizeWindows } from "../src/icons.ts";

const dir = "com.thebaconing.fenster.sdPlugin/imgs";
const svg = (size: number, inner: string, bg = "") =>
	`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">${bg}${inner}</svg>`;
const bg = `<rect width="48" height="48" rx="2" fill="${COLORS.bg}"/>`;
// Etwas Rand, damit das Symbol auf der Taste nicht am Rand klebt.
const inset = (inner: string, pad = 6) => `<g transform="translate(${pad} ${pad}) scale(${(48 - 2 * pad) / 48})">${inner}</g>`;
for (const d of ["actions/minimieren", "plugin"]) mkdirSync(`${dir}/${d}`, { recursive: true });

// Listen-Icons: einfarbig weiß, wie von Elgato empfohlen.
writeFileSync(`${dir}/actions/minimieren/icon.svg`, svg(20, minimizeWindows("#ffffff")));
writeFileSync(`${dir}/plugin/category-icon.svg`, svg(28, minimizeWindows("#ffffff")));

// Tasten-/Marketplace-Icons: farbig auf dunklem Grund.
const colored = inset(minimizeWindows(COLORS.text, COLORS.accent));
writeFileSync(`${dir}/actions/minimieren/key.svg`, svg(144, colored, bg));
writeFileSync(`${dir}/plugin/marketplace.svg`, svg(288, colored, bg));
console.log("Icons geschrieben");
