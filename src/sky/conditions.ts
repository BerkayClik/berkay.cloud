// What the weather below is called, and which sky it turns into.
// Shared by the page (label and look) and the Worker (validation).

export const SKY_STATES = ['clear', 'cloudy', 'overcast', 'fog', 'rain', 'snow', 'storm'] as const;
export type SkyState = (typeof SKY_STATES)[number];

export interface Condition {
	state: SkyState;
	/** Plain-language name of the weather, as the visitor reads it. */
	label: string;
	/** How far into the state the sky goes, 0 to 1. Rain has two steps: light (0.5) and full (1). */
	amount: number;
}

export function isSkyState(value: unknown): value is SkyState {
	return typeof value === 'string' && (SKY_STATES as readonly string[]).includes(value);
}

/** WMO weather interpretation codes, as Open-Meteo reports them. */
const CODES: Record<number, Condition> = {
	0: { state: 'clear', label: 'Clear', amount: 1 },
	1: { state: 'clear', label: 'Mostly clear', amount: 0.55 },
	2: { state: 'cloudy', label: 'Partly cloudy', amount: 1 },
	3: { state: 'overcast', label: 'Overcast', amount: 1 },
	45: { state: 'fog', label: 'Fog', amount: 1 },
	48: { state: 'fog', label: 'Freezing fog', amount: 1 },
	51: { state: 'rain', label: 'Light drizzle', amount: 0.5 },
	53: { state: 'rain', label: 'Drizzle', amount: 0.5 },
	55: { state: 'rain', label: 'Heavy drizzle', amount: 0.5 },
	56: { state: 'rain', label: 'Freezing drizzle', amount: 0.5 },
	57: { state: 'rain', label: 'Heavy freezing drizzle', amount: 0.5 },
	61: { state: 'rain', label: 'Light rain', amount: 0.5 },
	63: { state: 'rain', label: 'Rain', amount: 1 },
	65: { state: 'rain', label: 'Heavy rain', amount: 1 },
	66: { state: 'rain', label: 'Freezing rain', amount: 1 },
	67: { state: 'rain', label: 'Heavy freezing rain', amount: 1 },
	71: { state: 'snow', label: 'Light snow', amount: 0.6 },
	73: { state: 'snow', label: 'Snow', amount: 0.8 },
	75: { state: 'snow', label: 'Heavy snow', amount: 1 },
	77: { state: 'snow', label: 'Snow grains', amount: 0.6 },
	80: { state: 'rain', label: 'Light showers', amount: 0.5 },
	81: { state: 'rain', label: 'Showers', amount: 1 },
	82: { state: 'rain', label: 'Heavy showers', amount: 1 },
	85: { state: 'snow', label: 'Light snow showers', amount: 0.6 },
	86: { state: 'snow', label: 'Snow showers', amount: 1 },
	95: { state: 'storm', label: 'Thunderstorm', amount: 0.85 },
	96: { state: 'storm', label: 'Thunderstorm with hail', amount: 1 },
	97: { state: 'storm', label: 'Heavy thunderstorm', amount: 1 },
	99: { state: 'storm', label: 'Thunderstorm with hail', amount: 1 },
};

const STATE_LABELS: Record<SkyState, string> = {
	clear: 'Clear',
	cloudy: 'Partly cloudy',
	overcast: 'Overcast',
	fog: 'Fog',
	rain: 'Rain',
	snow: 'Snow',
	storm: 'Thunderstorm',
};

export function conditionFromCode(code: number): Condition | null {
	return CODES[code] ?? null;
}

/** The full-strength version of a state, for the preview switch. */
export function conditionFromState(state: SkyState): Condition {
	return { state, label: STATE_LABELS[state], amount: 1 };
}

/** What `/api/sky` answers with. */
export interface SkyReport {
	city: string | null;
	country: string | null;
	weather: {
		code: number;
		tempC: number;
		isDay: boolean;
		windKmh: number;
	} | null;
}
