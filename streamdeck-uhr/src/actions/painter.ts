import { type Effect, overlay, startAnimation, stopAnimation, withOverlay } from "../lauflicht.js";
import { toDataUrl } from "../render.js";

/** Das Nötige von DialAction – unabhängig vom Settings-Typ. */
type FeedbackTarget = { setFeedback(feedback: { canvas: string }): Promise<void> };

/**
 * Schickt SVGs an den Touchstreifen (aus streamdeck-lautstaerke übernommen).
 * Es läuft immer nur ein setFeedback, danach wird nur das jeweils neueste Bild gesendet;
 * unveränderte Bilder (z. B. jede Sekunde ohne Sekundenanzeige) werden gar nicht geschickt.
 *
 * Legt außerdem das Lauflicht (lauflicht.ts) über das Bild: paint() merkt sich das Grundbild, der gemeinsame Takt
 * zeichnet es mit dem aktuellen Ausschnitt des Effekts neu, solange der Effekt über diesem Regler ist.
 */
export class Painter {
	private base?: string;
	private last?: string;
	private next?: string;
	private busy = false;
	private effect: Effect = "aus";
	private column = 0;
	private period?: number;

	constructor(private readonly action: FeedbackTarget) {}

	paint(svg: string): void {
		this.base = svg;
		this.tick(Date.now());
	}

	/** Lauflicht einstellen; column = Spalte des Reglers (0 = ganz links), period = Abstand der Durchläufe in ms. */
	setEffect(effect: Effect, column: number, period?: number): void {
		this.effect = effect;
		this.column = column;
		this.period = period;
		if (effect === "aus") stopAnimation(this);
		else startAnimation(this);
		this.tick(Date.now());
	}

	/** Beim Verschwinden des Reglers aufrufen, damit der Takt ihn vergisst. */
	dispose(): void {
		stopAnimation(this);
	}

	tick(now: number): void {
		if (this.base === undefined) return;
		this.send(withOverlay(this.base, overlay(this.effect, this.column, now, this.base, this.period)));
	}

	private send(svg: string): void {
		if (svg === (this.next ?? this.last)) return;
		this.next = svg;
		if (!this.busy) void this.flush();
	}

	private async flush(): Promise<void> {
		this.busy = true;
		try {
			while (this.next !== undefined) {
				const svg = this.next;
				this.next = undefined;
				if (svg === this.last) continue;
				this.last = svg;
				await this.action.setFeedback({ canvas: toDataUrl(svg) }).catch(() => undefined);
			}
		} finally {
			this.busy = false;
		}
	}
}
