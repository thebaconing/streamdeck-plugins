/**
 * Wettersymbole als SVG-Fragmente (Koordinatensystem 48 × 48, skaliert auf size).
 * Farben an die Smaragd-Designvorgabe angelehnt: Sonne in Messing, Wolken in onSurfaceVariant; Regen bleibt blau.
 */
export type IconKind = "clear" | "partly" | "cloud" | "fog" | "rain" | "sleet" | "snow" | "storm";

const SUN = "#E2BE6A";
const CLOUD = "#C5C8B5";
const RAIN = "#7FB8E8";
const SNOW = "#EDE6D6";
const NIGHT_CUTOUT = "#10140B";
const MOON = "#FFDF9E";
const STORM_CLOUD = "#8F9281";
const WOOD = "#E2BE6A";

/** Zeichnet ein Wettersymbol in ein Quadrat (x, y, size). */
export function icon(kind: IconKind, x: number, y: number, size: number, tint?: string, night = false): string {
	const s = size / 48;
	const g = (inner: string) => `<g transform="translate(${x} ${y}) scale(${s})">${inner}</g>`;
	const cloud = (fill = tint ?? CLOUD, dy = 0) =>
		`<g transform="translate(0 ${dy})" fill="${fill}"><circle cx="18" cy="24" r="9"/><circle cx="28" cy="20" r="11"/><circle cx="36" cy="27" r="7"/><rect x="9" y="25" width="34" height="9" rx="4.5"/></g>`;
	const sun = (cx: number, cy: number, r: number) => {
		if (night) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${MOON}"/><circle cx="${cx + r * 0.55}" cy="${cy - r * 0.35}" r="${r}" fill="${NIGHT_CUTOUT}"/>`;
		const rays = Array.from({ length: 8 }, (_, i) => {
			const a = (i * Math.PI) / 4;
			const r1 = r + 3;
			const r2 = r + 7;
			return `<line x1="${cx + r1 * Math.cos(a)}" y1="${cy + r1 * Math.sin(a)}" x2="${cx + r2 * Math.cos(a)}" y2="${cy + r2 * Math.sin(a)}" stroke="${SUN}" stroke-width="2.5" stroke-linecap="round"/>`;
		}).join("");
		return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${SUN}"/>${rays}`;
	};
	const drops = (color: string) =>
		[14, 24, 34]
			.map((dx) => `<line x1="${dx}" y1="38" x2="${dx - 3}" y2="46" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>`)
			.join("");
	const flakes = (color: string) =>
		[
			[14, 40],
			[24, 45],
			[34, 40],
		]
			.map(([fx, fy]) => flake(fx, fy, 4, color))
			.join("");

	switch (kind) {
		case "clear":
			return g(sun(24, 24, 10));
		case "partly":
			return g(sun(17, 16, 8) + cloud(undefined, 6));
		case "cloud":
			return g(cloud(undefined, 2));
		case "fog":
			return g(
				cloud(undefined, -4) +
					[36, 42].map((ly) => `<line x1="8" y1="${ly}" x2="40" y2="${ly}" stroke="${CLOUD}" stroke-width="2.5" stroke-linecap="round"/>`).join(""),
			);
		case "rain":
			return g(cloud(undefined, -4) + drops(RAIN));
		case "sleet":
			return g(cloud(undefined, -4) + drops(RAIN) + flake(24, 44, 3, SNOW));
		case "snow":
			return tint ? g(flake(24, 24, 18, tint)) : g(cloud(undefined, -4) + flakes(SNOW));
		case "storm":
			return g(cloud(STORM_CLOUD, -4) + `<polygon points="26,30 18,42 24,42 20,48 32,36 26,36 30,30" fill="${SUN}"/>`);
	}
}

function flake(cx: number, cy: number, r: number, color: string): string {
	const w = Math.max(1.5, r / 4);
	return [0, 60, 120]
		.map((a) => {
			const rad = (a * Math.PI) / 180;
			const dx = r * Math.cos(rad);
			const dy = r * Math.sin(rad);
			return `<line x1="${cx - dx}" y1="${cy - dy}" x2="${cx + dx}" y2="${cy + dy}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
		})
		.join("");
}

/** Schneeschaufel (schräg, Holzstiel mit D-Griff, dunkles Blatt mit Schnee); passt ganz ins 48er-Quadrat. */
export function shovel(x: number, y: number, size: number, blade = "#262D1F"): string {
	const s = size / 48;
	return (
		`<g transform="translate(${x} ${y}) scale(${s})"><g transform="translate(24 24) rotate(35) scale(0.82) translate(-24 -24)">` +
		`<rect x="17" y="0" width="14" height="9" rx="3.5" fill="none" stroke="${WOOD}" stroke-width="3"/>` +
		`<line x1="24" y1="9" x2="24" y2="31" stroke="${WOOD}" stroke-width="3.6" stroke-linecap="round"/>` +
		`<path d="M12 29 H36 L33.5 45 Q24 49 14.5 45 Z" fill="${blade}" stroke="${SNOW}" stroke-width="1.6" stroke-linejoin="round"/>` +
		`<path d="M14.5 31 Q19 24.5 24 28 Q29 23.5 33.5 31 Z" fill="${SNOW}"/>` +
		`</g></g>`
	);
}
