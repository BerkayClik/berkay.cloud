// One look per kind of weather. Every look is the same place seen from the same seat:
// above the deck, low sun ahead. The weather changes what the deck is made of, what
// hangs above it and how the light gets through. The camera never goes below.

import type { Condition, SkyState } from './conditions';

type RGB = readonly [number, number, number];

export interface Look {
	// --- the sky ---------------------------------------------------------------
	/** Colour of the slit right at the horizon. */
	horizon: RGB;
	/** The haze band just above it; the far deck dissolves into this. */
	low: RGB;
	mid: RGB;
	zenith: RGB;
	/** How tall the haze band stands. 1 is the usual crisp band. */
	hazeHeight: number;
	sunColor: RGB;
	/** The hard disc of the sun and its tight glare. */
	disc: number;
	/** The wide glow around it. */
	bloom: number;
	/** A second cloud layer above the seat, 0 to 1. Leaves a slit of light at the horizon. */
	veil: number;
	veilColor: RGB;
	/** Rain shafts hanging from the upper layer in the distance. */
	curtains: number;
	/** The 22-degree ice halo and its sundog. */
	halo: number;

	// --- the deck ----------------------------------------------------------------
	/** Height of the puffs. Low is a flat sheet, high is heaped. */
	rough: number;
	/** How far the distant deck piles into towers. */
	tower: number;
	/** Small-scale detail. Low smooths the deck into fog or stratus. */
	fine: number;
	/** Long rolls across a stratus sheet, row behind row to the horizon. */
	billow: number;
	/** Storm cells: columns of cloud standing between the deck and the ceiling, on the horizon. */
	cells: number;
	/** How far the deck breaks into islands with open air between them, 0 to 1. */
	gap: number;
	/** What shows through the gaps: the air below. */
	depth: RGB;
	crease: RGB;
	crest: RGB;
	deckSun: RGB;
	deckSky: RGB;
	/** Light coming through the tops when looking toward the sun. */
	glow: number;
	/** Level light from the horizon slit catching only the tops that face it. */
	rim: RGB;
	/** Strength of cast shadows: 1 under a bare sun, low under a veil. */
	shade: number;
	/** Density of the haze the deck fades into. */
	fog: number;
	/** How low on the sky the haze takes its colour: lower melts the far deck into the horizon slit. */
	hazeDip: number;
	/** Drift speed of the deck, as a multiple of the calm default. */
	drift: number;

	// --- light on the ball -------------------------------------------------------
	key: RGB;
	keyPower: number;
	fill: number;
	bounce: number;
	reflections: number;
	exposure: number;

	// --- extras --------------------------------------------------------------------
	/** Lightning inside the distant deck. */
	flash: number;
	/** Ice crystals glinting in the air. */
	ice: number;
}

/** The sky the site was designed around: late afternoon over broken cumulus. */
const cloudy: Look = {
	horizon: [1.0, 0.62, 0.33],
	low: [0.52, 0.56, 0.86],
	mid: [0.035, 0.14, 0.56],
	zenith: [0.008, 0.04, 0.24],
	hazeHeight: 1,
	sunColor: [1.0, 0.56, 0.24],
	disc: 1,
	bloom: 1,
	veil: 0,
	veilColor: [0.4, 0.44, 0.56],
	curtains: 0,
	halo: 0,
	rough: 1,
	tower: 1,
	fine: 1,
	billow: 0,
	cells: 0,
	gap: 0,
	depth: [0.03, 0.12, 0.5],
	crease: [0.33, 0.4, 0.76],
	crest: [0.98, 0.96, 0.95],
	deckSun: [1.0, 0.68, 0.4],
	deckSky: [0.22, 0.31, 0.78],
	glow: 1,
	rim: [0, 0, 0],
	shade: 1,
	fog: 0.019,
	hazeDip: 0.035,
	drift: 1,
	key: [1.0, 0.72, 0.46],
	keyPower: 4.2,
	fill: 1.25,
	bounce: 1.5,
	reflections: 0.8,
	exposure: 0.8,
	flash: 0,
	ice: 0,
};

export const LOOKS: Record<SkyState, Look> = {
	cloudy,

	// A low, calm field of fair-weather cumulus with the blue showing through,
	// a sharp sun and a horizon you can see all the way to.
	clear: {
		...cloudy,
		low: [0.4, 0.5, 0.9],
		mid: [0.028, 0.14, 0.6],
		zenith: [0.006, 0.035, 0.24],
		rough: 0.85,
		tower: 0.75,
		gap: 1,
		depth: [0.012, 0.06, 0.34],
		deckSun: [1.05, 0.72, 0.43],
		fog: 0.012,
		drift: 0.6,
	},

	// Between two layers: a flat stratus sheet below, a grey ceiling above,
	// and a pale slit of daylight where they meet.
	overcast: {
		...cloudy,
		horizon: [0.9, 0.8, 0.7],
		low: [0.4, 0.44, 0.54],
		mid: [0.13, 0.16, 0.24],
		zenith: [0.022, 0.034, 0.075],
		sunColor: [0.95, 0.85, 0.72],
		disc: 0.05,
		bloom: 0.8,
		veil: 0.95,
		veilColor: [0.09, 0.12, 0.2],
		rough: 0.34,
		tower: 0.1,
		fine: 0.55,
		crease: [0.58, 0.62, 0.74],
		crest: [0.7, 0.72, 0.78],
		deckSun: [0.34, 0.3, 0.26],
		deckSky: [0.34, 0.37, 0.48],
		glow: 0.8,
		shade: 0.45,
		fog: 0.022,
		drift: 0.8,
		key: [0.92, 0.88, 0.84],
		keyPower: 1.5,
		fill: 1.3,
		bounce: 1.0,
		reflections: 0.9,
		billow: 0.62,
		hazeDip: 0.012,
	},

	// Fog is a clear sky over a sea of milk: the deck goes flat and smooth,
	// the haze stands tall and the sun blooms in it.
	fog: {
		...cloudy,
		horizon: [1.0, 0.86, 0.7],
		low: [0.66, 0.72, 0.92],
		mid: [0.045, 0.15, 0.55],
		zenith: [0.01, 0.045, 0.25],
		hazeHeight: 1.22,
		sunColor: [1.0, 0.72, 0.45],
		disc: 0.5,
		bloom: 0.68,
		rough: 0.3,
		tower: 0,
		fine: 0.25,
		crease: [0.5, 0.55, 0.78],
		crest: [0.99, 0.97, 0.95],
		deckSun: [0.9, 0.68, 0.47],
		deckSky: [0.38, 0.44, 0.76],
		glow: 1.3,
		shade: 0.5,
		fog: 0.045,
		drift: 0.3,
		keyPower: 3.2,
		fill: 1.5,
		billow: 0.3,
		hazeDip: 0.004,
	},

	// A thick, dark, heaped deck under a low ceiling, with rain shafts
	// smearing the slit of light on the horizon.
	rain: {
		...cloudy,
		horizon: [0.62, 0.5, 0.4],
		low: [0.17, 0.19, 0.25],
		mid: [0.06, 0.075, 0.12],
		zenith: [0.008, 0.014, 0.035],
		sunColor: [0.85, 0.7, 0.55],
		disc: 0,
		bloom: 0.45,
		veil: 1,
		veilColor: [0.04, 0.055, 0.1],
		curtains: 1,
		rough: 1.15,
		tower: 0.9,
		crease: [0.035, 0.045, 0.085],
		crest: [0.32, 0.35, 0.44],
		deckSun: [0.22, 0.19, 0.16],
		deckSky: [0.18, 0.21, 0.31],
		glow: 0.3,
		shade: 0.3,
		fog: 0.026,
		drift: 1.8,
		key: [0.8, 0.8, 0.82],
		keyPower: 1.1,
		fill: 0.9,
		bounce: 0.8,
		reflections: 0.9,
		hazeDip: 0.02,
	},

	// Cold and bright: a thin ice veil with a halo around a white sun,
	// a soft blue-white deck and crystals glinting in the air.
	snow: {
		...cloudy,
		horizon: [0.96, 0.88, 0.86],
		low: [0.6, 0.69, 0.86],
		mid: [0.045, 0.12, 0.38],
		zenith: [0.012, 0.045, 0.2],
		hazeHeight: 1,
		sunColor: [1.0, 0.96, 0.9],
		disc: 0.55,
		bloom: 0.55,
		veil: 0.5,
		veilColor: [0.085, 0.15, 0.35],
		halo: 1,
		rough: 0.55,
		tower: 0.3,
		fine: 0.6,
		crease: [0.42, 0.53, 0.82],
		crest: [0.99, 1.0, 1.0],
		deckSun: [0.88, 0.86, 0.86],
		deckSky: [0.34, 0.44, 0.8],
		glow: 0.8,
		shade: 0.7,
		fog: 0.024,
		drift: 0.7,
		key: [1.0, 0.97, 0.94],
		keyPower: 3,
		fill: 1.5,
		ice: 1,
		billow: 0.4,
		hazeDip: 0.014,
	},

	// The anvil overhead, towers on the horizon, an amber slit under them
	// raking the tops, and lightning as a glow inside the far deck.
	storm: {
		...cloudy,
		horizon: [1.0, 0.5, 0.13],
		low: [0.045, 0.055, 0.115],
		mid: [0.018, 0.024, 0.062],
		zenith: [0.003, 0.005, 0.016],
		sunColor: [1.0, 0.5, 0.15],
		disc: 0,
		bloom: 0.3,
		veil: 1,
		veilColor: [0.012, 0.018, 0.048],
		curtains: 1,
		rough: 1.3,
		tower: 0.6,
		crease: [0.012, 0.017, 0.05],
		crest: [0.16, 0.19, 0.32],
		deckSun: [0.11, 0.115, 0.15],
		deckSky: [0.1, 0.14, 0.32],
		glow: 1.2,
		shade: 0.8,
		fog: 0.019,
		drift: 2.6,
		key: [1.0, 0.6, 0.3],
		keyPower: 1.2,
		fill: 0.5,
		bounce: 0.45,
		reflections: 1,
		flash: 1,
		cells: 1,
		hazeDip: 0.045,
		rim: [0.5, 0.2, 0.05],
	},
};

// Drizzle and light rain: the same low ceiling and rain shafts, but over a pale stratus deck.
// Rain comes in two steps rather than a blend, so the deck is always clearly light or clearly
// dark and the text lying on it can be read.
const lightRain: Look = {
	...LOOKS.overcast,
	horizon: [0.8, 0.7, 0.6],
	low: [0.32, 0.35, 0.45],
	mid: [0.09, 0.115, 0.19],
	zenith: [0.014, 0.022, 0.052],
	bloom: 0.55,
	veil: 1,
	veilColor: [0.06, 0.08, 0.145],
	curtains: 0.62,
	rough: 0.42,
	tower: 0.4,
	fine: 0.65,
	crease: [0.58, 0.62, 0.75],
	crest: [0.7, 0.72, 0.79],
	deckSun: [0.3, 0.27, 0.24],
	deckSky: [0.37, 0.4, 0.52],
	glow: 0.6,
	fog: 0.024,
	drift: 1.4,
	keyPower: 1.3,
	fill: 1.15,
	billow: 0.7,
	hazeDip: 0.014,
	shade: 0.45,
};

/** A shallow version of a state starts from the sky it grows out of. */
const GROWS_FROM: Partial<Record<SkyState, SkyState>> = {
	clear: 'cloudy',
	snow: 'overcast',
	storm: 'rain',
};

/** Rain below this amount is the light-rain sky; from here up it is the full one. */
const HEAVY_RAIN = 0.7;

export function mixLooks(a: Look, b: Look, t: number): Look {
	const out: Record<string, number | RGB> = {};
	for (const key of Object.keys(a) as (keyof Look)[]) {
		const from = a[key];
		const to = b[key];
		if (typeof from === 'number' && typeof to === 'number') {
			out[key] = from + (to - from) * t;
		} else if (typeof from !== 'number' && typeof to !== 'number') {
			out[key] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
		}
	}
	return out as unknown as Look;
}

export function lookFor(condition: Condition): Look {
	if (condition.state === 'rain') return condition.amount < HEAVY_RAIN ? lightRain : LOOKS.rain;
	const full = LOOKS[condition.state];
	const from = GROWS_FROM[condition.state];
	if (!from || condition.amount >= 1) return full;
	return mixLooks(LOOKS[from], full, condition.amount);
}

/** The colour at the top edge of each sky, for the browser's own chrome around the page. */
const TOP_EDGE: Record<SkyState, string> = {
	clear: '#294aa4',
	cloudy: '#2d4ca1',
	overcast: '#565a6a',
	fog: '#2f53a4',
	rain: '#30303c',
	snow: '#475d95',
	storm: '#0c0a15',
};

export function topEdge(condition: Condition): string {
	return condition.state === 'rain' && condition.amount < HEAVY_RAIN ? '#414453' : TOP_EDGE[condition.state];
}

/** Whether text laid over the cloud deck needs to be light to be read. */
export function deckIsDark(condition: Condition): boolean {
	return condition.state === 'storm' || (condition.state === 'rain' && condition.amount >= HEAVY_RAIN);
}
