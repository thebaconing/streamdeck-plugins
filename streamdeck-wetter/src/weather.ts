import type { IconKind } from "./icons.js";

/**
 * Wetterdaten von Open-Meteo (kostenlos, ohne API-Key) und Auswertung der Schneewarnung.
 */

export type Location = { name: string; latitude: number; longitude: number };

export type SnowCheck = {
	/** "heute früh" oder "morgen früh" */
	label: string;
	/** Summe Neuschnee im Zeitfenster in cm */
	totalCm: number;
	/** Stunde mit dem meisten Schneefall, z. B. "04:00" */
	peakHour: string | null;
	/** Fensterende, z. B. "07:00" */
	until: string;
	/** Tiefsttemperatur im Fenster */
	minTemp: number | null;
	level: "none" | "maybe" | "warn";
};

export type WeatherData = {
	location: string;
	fetchedAt: Date;
	current: { temp: number; feels: number; code: number; isDay: boolean; wind: number };
	tomorrow: { code: number; max: number; min: number; precipProb: number; precipMm: number; snowCm: number; windMax: number };
	snow: SnowCheck;
};

export type SnowSettings = { thresholdCm: number; clearHour: number };

const geoCache = new Map<string, Location>();

/** Ortsnamen (z. B. "Hamburg" oder "12345") in Koordinaten auflösen. */
export async function geocode(query: string): Promise<Location> {
	const key = query.trim().toLowerCase();
	const cached = geoCache.get(key);
	if (cached) return cached;

	const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
	url.searchParams.set("name", query.trim());
	url.searchParams.set("count", "1");
	url.searchParams.set("language", "de");
	url.searchParams.set("format", "json");

	const res = await fetch(url);
	if (!res.ok) throw new Error(`Geocoding HTTP ${res.status}`);
	const json = (await res.json()) as { results?: { name: string; latitude: number; longitude: number }[] };
	const hit = json.results?.[0];
	if (!hit) throw new Error(`Ort „${query}“ nicht gefunden`);

	const loc = { name: hit.name, latitude: hit.latitude, longitude: hit.longitude };
	geoCache.set(key, loc);
	return loc;
}

type ForecastResponse = {
	current: {
		time: string;
		temperature_2m: number;
		apparent_temperature: number;
		weather_code: number;
		is_day: number;
		wind_speed_10m: number;
	};
	hourly: { time: string[]; snowfall: number[]; temperature_2m: number[] };
	daily: {
		time: string[];
		weather_code: number[];
		temperature_2m_max: number[];
		temperature_2m_min: number[];
		precipitation_probability_max: number[];
		precipitation_sum: number[];
		snowfall_sum: number[];
		wind_speed_10m_max: number[];
	};
};

export async function fetchWeather(loc: Location, snow: SnowSettings): Promise<WeatherData> {
	const url = new URL("https://api.open-meteo.com/v1/forecast");
	url.searchParams.set("latitude", String(loc.latitude));
	url.searchParams.set("longitude", String(loc.longitude));
	url.searchParams.set(
		"current",
		"temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m",
	);
	url.searchParams.set("hourly", "snowfall,temperature_2m");
	url.searchParams.set(
		"daily",
		"weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,snowfall_sum,wind_speed_10m_max",
	);
	url.searchParams.set("timezone", "auto");
	url.searchParams.set("forecast_days", "3");

	const res = await fetch(url);
	if (!res.ok) throw new Error(`Wetter HTTP ${res.status}`);
	const d = (await res.json()) as ForecastResponse;

	return {
		location: loc.name,
		fetchedAt: new Date(),
		current: {
			temp: d.current.temperature_2m,
			feels: d.current.apparent_temperature,
			code: d.current.weather_code,
			isDay: d.current.is_day === 1,
			wind: d.current.wind_speed_10m,
		},
		tomorrow: {
			code: d.daily.weather_code[1],
			max: d.daily.temperature_2m_max[1],
			min: d.daily.temperature_2m_min[1],
			precipProb: d.daily.precipitation_probability_max[1] ?? 0,
			precipMm: d.daily.precipitation_sum[1] ?? 0,
			snowCm: d.daily.snowfall_sum[1] ?? 0,
			windMax: d.daily.wind_speed_10m_max[1] ?? 0,
		},
		snow: checkSnow(d, snow),
	};
}

/**
 * Neuschnee bis zur Räumzeit aufsummieren.
 * Ziel ist der nächste Morgen: vor der Räumzeit ist das "heute früh", danach "morgen früh".
 * Das Fenster beginnt frühestens um 18 Uhr am Vorabend (Schnee vom Tag davor ist schon sichtbar)
 * und nie vor der aktuellen Stunde. Zeiten sind Ortszeit des Standorts (timezone=auto).
 */
export function checkSnow(d: ForecastResponse, s: SnowSettings): SnowCheck {
	const now = d.current.time; // "YYYY-MM-DDTHH:MM"
	const today = now.slice(0, 10);
	const nowHour = Number(now.slice(11, 13));
	const hh = String(s.clearHour).padStart(2, "0");

	const beforeClear = nowHour < s.clearHour;
	const targetDay = beforeClear ? today : d.daily.time[1];
	const eveningBefore = `${beforeClear ? addDays(today, -1) : today}T18:00`;
	const nowSlot = `${today}T${String(nowHour).padStart(2, "0")}:00`;
	const start = nowSlot > eveningBefore ? nowSlot : eveningBefore;
	const end = `${targetDay}T${hh}:00`;

	let total = 0;
	let peak = 0;
	let peakHour: string | null = null;
	let minTemp: number | null = null;

	d.hourly.time.forEach((t, i) => {
		// Der Stundenwert bei t ist die Summe der vorangegangenen Stunde.
		if (t <= start || t > end) return;
		const cm = d.hourly.snowfall[i] ?? 0;
		total += cm;
		if (cm > peak) {
			peak = cm;
			peakHour = t.slice(11, 16);
		}
		const temp = d.hourly.temperature_2m[i];
		if (temp != null && (minTemp === null || temp < minTemp)) minTemp = temp;
	});

	total = Math.round(total * 10) / 10;
	const level = total >= s.thresholdCm ? "warn" : total >= s.thresholdCm / 2 && total > 0 ? "maybe" : "none";

	return {
		label: beforeClear ? "heute früh" : "morgen früh",
		totalCm: total,
		peakHour,
		until: `${hh}:00`,
		minTemp,
		level,
	};
}

function addDays(isoDate: string, days: number): string {
	const dt = new Date(`${isoDate}T12:00:00Z`);
	dt.setUTCDate(dt.getUTCDate() + days);
	return dt.toISOString().slice(0, 10);
}

/** WMO-Wettercode in Text und Symbolart übersetzen. */
export function describeCode(code: number): { text: string; icon: IconKind } {
	if (code === 0) return { text: "Klar", icon: "clear" };
	if (code === 1) return { text: "Überw. klar", icon: "partly" };
	if (code === 2) return { text: "Teils bewölkt", icon: "partly" };
	if (code === 3) return { text: "Bedeckt", icon: "cloud" };
	if (code === 45 || code === 48) return { text: "Nebel", icon: "fog" };
	if (code >= 51 && code <= 55) return { text: "Niesel", icon: "rain" };
	if (code === 56 || code === 57) return { text: "Glatteis", icon: "sleet" };
	if (code >= 61 && code <= 65) return { text: code === 65 ? "Starkregen" : "Regen", icon: "rain" };
	if (code === 66 || code === 67) return { text: "Eisregen", icon: "sleet" };
	if (code >= 71 && code <= 77) return { text: code === 75 ? "Starker Schnee" : "Schnee", icon: "snow" };
	if (code >= 80 && code <= 82) return { text: "Schauer", icon: "rain" };
	if (code === 85 || code === 86) return { text: "Schneeschauer", icon: "snow" };
	if (code >= 95) return { text: "Gewitter", icon: "storm" };
	return { text: "–", icon: "cloud" };
}
