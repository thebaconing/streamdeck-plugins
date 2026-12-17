// Erzeugt die Plugin-Icons (SVG) aus den Symbolen des Renderers (Ansatz aus streamdeck-wetter übernommen).
import { mkdirSync, writeFileSync } from "node:fs";
import { COLORS, mic, speaker, swapArrows } from "../src/icons.ts";

const dir = "com.thebaconing.lautstaerke.sdPlugin/imgs";
const svg = (size: number, inner: string, bg = "") =>
	`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">${bg}${inner}</svg>`;
const bg = `<rect width="48" height="48" rx="2" fill="${COLORS.bg}"/>`;
for (const d of ["actions/lautstaerke", "actions/geraet", "plugin"]) mkdirSync(`${dir}/${d}`, { recursive: true });

// Listen-Icons: einfarbig weiß, wie von Elgato empfohlen.
writeFileSync(`${dir}/actions/lautstaerke/icon.svg`, svg(20, speaker(0, 0, 48, { color: "#ffffff" })));
writeFileSync(`${dir}/plugin/category-icon.svg`, svg(28, speaker(0, 0, 48, { color: "#ffffff" })));
const swap = swapArrows();
writeFileSync(`${dir}/actions/geraet/icon.svg`, svg(20, speaker(-4, 4, 34, { level: 1, color: "#ffffff" }) + swap));

// Regler-/Marketplace-Icons: farbig auf dunklem Grund.
const volume = speaker(4, 2, 30, { color: COLORS.output }) + mic(26, 20, 24, { color: COLORS.input });
writeFileSync(`${dir}/actions/lautstaerke/dial.svg`, svg(144, volume, bg));
writeFileSync(`${dir}/plugin/marketplace.svg`, svg(288, volume, bg));
const swapColored = swapArrows(COLORS.text);
writeFileSync(`${dir}/actions/geraet/dial.svg`, svg(144, speaker(0, 8, 32, { level: 1, color: COLORS.output }) + swapColored, bg));
console.log("Icons geschrieben");
