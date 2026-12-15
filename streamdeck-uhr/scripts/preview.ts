// Schreibt alle Designs als SVG-Vorschau (mit und ohne Sekunden) in den angegebenen Ordner.
// Aufruf: node scripts/preview.ts <ordner>
import { mkdirSync, writeFileSync } from "node:fs";
import { DESIGNS, renderClock } from "../src/render.ts";

const out = process.argv[2] ?? "preview";
mkdirSync(out, { recursive: true });
const now = new Date(2026, 11, 15, 14, 39, 27);
for (const design of DESIGNS) {
	writeFileSync(`${out}/${design.id}.svg`, renderClock(now, { design, seconds: false }));
	writeFileSync(`${out}/${design.id}-sek.svg`, renderClock(now, { design, seconds: true }));
}
console.log(`${DESIGNS.length * 2} Vorschauen in ${out}`);
