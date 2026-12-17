// Erzeugt die Plugin-Icons (SVG) aus den Wettersymbolen des Renderers.
import { writeFileSync } from "node:fs";
import { icon } from "../src/icons.ts";

const dir = "com.thebaconing.wetter.sdPlugin/imgs";
const svg = (size: number, inner: string, bg = "") =>
	`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">${bg}${inner}</svg>`;

// Listen-Icons: einfarbig weiß, wie von Elgato empfohlen.
const mono = icon("snow", 0, 0, 48, "#ffffff");
writeFileSync(`${dir}/actions/wetter/icon.svg`, svg(20, mono));
writeFileSync(`${dir}/plugin/category-icon.svg`, svg(28, mono));

// Regler-/Marketplace-Icon: farbig auf dunklem Grund.
const colored = icon("partly", 4, 2, 40) ;
// Grund und Radius nach der Smaragd-Designvorgabe (background, 2 dp).
const bg = `<rect width="48" height="48" rx="2" fill="#10140B"/>`;
writeFileSync(`${dir}/actions/wetter/dial.svg`, svg(144, colored + icon("snow", 26, 28, 18, "#7FB8E8"), bg));
writeFileSync(`${dir}/plugin/marketplace.svg`, svg(288, colored + icon("snow", 26, 28, 18, "#7FB8E8"), bg));
console.log("Icons geschrieben");
