import { toDataUrl } from "../render.js";

/** Das Nötige von DialAction – unabhängig vom Settings-Typ. */
type FeedbackTarget = { setFeedback(feedback: { canvas: string }): Promise<void> };

/**
 * Schickt SVGs an den Touchstreifen (aus streamdeck-lautstaerke übernommen).
 * Es läuft immer nur ein setFeedback, danach wird nur das jeweils neueste Bild gesendet;
 * unveränderte Bilder (z. B. jede Sekunde ohne Sekundenanzeige) werden gar nicht geschickt.
 */
export class Painter {
	private last?: string;
	private next?: string;
	private busy = false;

	constructor(private readonly action: FeedbackTarget) {}

	paint(svg: string): void {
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
