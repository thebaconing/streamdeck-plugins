// Erzeugt die README-Bilder (docs/*.png) mit den echten Render-Funktionen und Beispieldaten.
// Aufruf: node scripts/screenshots.ts  (Windows, benötigt Microsoft Edge; Muster aus streamdeck-uhr/scripts/preview.ts)
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// Die Quellen importieren sich mit ".js" (für Rollup); ohne Build liegt dort nur die .ts-Datei.
registerHooks({
	resolve(spec, ctx, next) {
		try {
			return next(spec, ctx);
		} catch (err) {
			if (spec.startsWith(".") && spec.endsWith(".js")) return next(spec.slice(0, -3) + ".ts", ctx);
			throw err;
		}
	},
});

const OUT = resolve("docs");
const TMP = mkdtempSync(join(tmpdir(), "screenshots-"));
mkdirSync(OUT, { recursive: true });

/** Felder von je 200 × 100 px nebeneinander, wie auf dem Touchstreifen des Stream Deck +. */
function grid(panels: string[], cols = panels.length, w = 200, h = 100): { svg: string; width: number; height: number } {
	const rows = Math.ceil(panels.length / cols);
	const body = panels.map((p, i) => p.replace("<svg ", `<svg x="${(i % cols) * w}" y="${Math.floor(i / cols) * h}" `)).join("");
	const width = cols * w;
	const height = rows * h;
	return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`, width, height };
}

/** SVG über Edge als PNG in doppelter Auflösung nach docs/ schreiben. */
function png(name: string, img: { svg: string; width: number; height: number }) {
	const svgPath = join(TMP, `${name}.svg`);
	writeFileSync(svgPath, img.svg);
	execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "scripts/svg-to-png.ps1",
		svgPath, join(OUT, `${name}.png`), String(img.width * 2), String(img.height * 2)], { stdio: "inherit" });
	console.log(`docs/${name}.png`);
}

const { renderPicker, renderVolume } = await import("../src/render.ts");
type AudioState = import("../src/audio.ts").AudioState;

const speakers = { id: "1", name: "Lautsprecher", detail: "Realtek(R) Audio" };
const headset = { id: "2", name: "Kopfhörer", detail: "USB-Headset" };
const monitor = { id: "3", name: "Monitor", detail: "NVIDIA High Definition Audio" };
const mic = { id: "4", name: "Mikrofon", detail: "USB-Mikrofon" };

const state = (volume: number, muted = false): AudioState => ({
	status: "ok",
	output: { device: speakers, volume, muted },
	input: { device: mic, volume: 0.8, muted: false },
	devices: { output: [speakers, headset, monitor], input: [mic] },
});

png("lautstaerke", grid([
	renderVolume(state(0.45), "output"),
	renderVolume(state(0.45), "input"),
	renderVolume(state(0.45, true), "output"),
	renderPicker(state(0.45), { flow: "output", devices: [speakers, headset, monitor], index: 1, defaultId: "1", pending: true }),
]));

rmSync(TMP, { recursive: true, force: true });
