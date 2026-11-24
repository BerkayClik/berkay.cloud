// The landing page scene: a sea of clouds in late-afternoon light and one ball on it.
// The ball rolls after the pointer across the cloud deck, jumps on a click or tap,
// and gets knocked away when the pointer sweeps through it.
//
// The weather below decides what the sky and the deck look like (`src/sky/looks.ts`),
// but the seat never moves: the camera is always above the deck.

import * as THREE from 'three';
import { mixLooks, type Look } from '../sky/looks';

const RADIUS = 0.72;
const BASE = 1.0; // resting height of the cloud deck under the play area
const TOPS = 1.38; // how far the tops of the puffs stand above it
/**
 * Bearings of the storm cells that lightning strikes, in radians right of straight ahead; the same
 * as in the sky shader. The third cell there stands behind the name and is left dark, so a flash
 * never takes the ground out from under the lettering.
 */
const CELLS: readonly number[] = [-0.04, 0.37];
const GRAVITY = 24;
const SUN = new THREE.Vector3(0.2075, 0.0663, -0.976).normalize();

/** The slow swell of the deck. Written with sines so the physics can follow the same surface. */
function swell(x: number, z: number): number {
	return 0.28 * Math.sin(x * 0.21 + 1.3) + 0.22 * Math.sin(z * 0.17 - 0.6) + 0.16 * Math.sin((x + z) * 0.11 + 2.1);
}

const NOISE_GLSL = /* glsl */ `
	vec2 hash2(vec2 p) {
		p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
		return fract(sin(p) * 43758.5453);
	}
	float vnoise(vec2 p) {
		vec2 i = floor(p);
		vec2 f = fract(p);
		vec2 u = f * f * (3.0 - 2.0 * f);
		float a = hash2(i).x;
		float b = hash2(i + vec2(1.0, 0.0)).x;
		float c = hash2(i + vec2(0.0, 1.0)).x;
		float d = hash2(i + vec2(1.0, 1.0)).x;
		return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
	}
`;

const SKY_GLSL = /* glsl */ `
	uniform vec3 uSun;
	uniform vec3 uHorizon;
	uniform vec3 uLow;
	uniform vec3 uMid;
	uniform vec3 uZenith;
	uniform vec3 uSunColor;
	uniform float uHazeHeight;
	uniform float uDisc;
	uniform float uBloom;
	vec3 skyColor(vec3 dir, float glare) {
		float y = clamp(dir.y, -0.2, 1.0);
		float h = y / uHazeHeight;
		vec3 col = mix(uHorizon, uLow, smoothstep(0.0, 0.04, h));
		col = mix(col, uMid, smoothstep(0.025, 0.105, h));
		col = mix(col, uZenith, smoothstep(0.12, 0.55, y));
		float d = max(dot(normalize(dir), uSun), 0.0);
		col += uSunColor * (pow(d, 18.0) * 0.13 * uBloom + pow(d, 110.0) * 0.5 * glare * uBloom + pow(d, 1300.0) * 22.0 * glare * uDisc);
		return col;
	}
`;

const DECK_GLSL = /* glsl */ `
	uniform float uTime;
	uniform float uBase;
	uniform float uRadius;
	uniform float uContact;
	uniform vec3 uBall;
	uniform vec4 uImpact; // x, z, age in seconds, strength
	uniform float uRough;
	uniform float uTower;
	uniform float uFine;
	uniform float uGap;
	uniform float uBillow;
	uniform float uSeat;
	// One rounded dome per cell: the cauliflower top of a cumulus.
	float dome(vec2 p) {
		vec2 i = floor(p);
		vec2 f = fract(p);
		float d = 1.0;
		for (int y = -1; y <= 1; y++) {
			for (int x = -1; x <= 1; x++) {
				vec2 g = vec2(float(x), float(y));
				vec2 r = g + hash2(i + g) - f;
				d = min(d, dot(r, r));
			}
		}
		return sqrt(max(1.0 - d, 0.0));
	}
	float swell(vec2 p) {
		return 0.28 * sin(p.x * 0.21 + 1.3) + 0.22 * sin(p.y * 0.17 - 0.6) + 0.16 * sin((p.x + p.y) * 0.11 + 2.1);
	}
	// 0 where the deck is whole, 1 in the middle of a gap. The cloud thins out gently toward a gap,
	// and the island under the ball never opens.
	float opening(vec2 p, vec2 q) {
		float field = vnoise(q * 0.085 + 31.0);
		float reach = smoothstep(7.0, 16.0, length(p - vec2(0.0, 2.0)));
		return uGap * reach * smoothstep(0.58, 0.3, field);
	}
	float deckHeight(vec2 p) {
		vec2 q = p + vec2(uTime * 0.2, uTime * 0.05);
		vec2 w = q + 0.9 * vec2(vnoise(q * 0.13 + 3.1), vnoise(q * 0.13 + 7.7));
		float h = 0.0;
		float amp = 1.5;
		float freq = 0.3;
		float seen = length(p - cameraPosition.xz);
		float fine = smoothstep(5.0, 26.0, seen);
		for (int i = 0; i < OCTAVES; i++) {
			h += amp * dome(w * freq) * (i > 1 ? fine : 1.0) * (i > 0 ? uFine : 1.0);
			amp *= 0.47;
			freq *= 2.13;
			w += 17.3;
		}
		// Far from the ball the same puffs pile up into towers.
		float away = length(p - vec2(0.0, 3.0));
		float far = smoothstep(8.0, 55.0, away);
		float mass = smoothstep(0.38, 0.8, vnoise(q * 0.024 + 20.0));
		float height = uBase + swell(p) + h * (0.62 + far * (0.4 + 0.9 * mass) * uTower) * uRough + far * mass * 0.5 * uTower;
		// A sheet that does not pile up still climbs a little toward the horizon,
		// so the horizon sits where it does over the heaped deck.
		height += far * (1.0 - uTower) * 0.9;

		// Stratus is not flat from above: it lies in long rolls, row behind row to the horizon.
		if (uBillow > 0.001) {
			float bend = vnoise(q * 0.055 + 13.0) * 5.5;
			float row = sin(q.y * 0.9 + q.x * 0.2 + bend);
			float roll = sqrt(0.5 + 0.5 * row);
			float patchy = 0.45 + 0.85 * vnoise(q * 0.12 + 2.0);
			height += uBillow * roll * patchy * (1.0 - 0.75 * smoothstep(70.0, 190.0, seen));
		}

		// On a clear day the deck breaks up and the air below shows between the islands.
		if (uGap > 0.001) height = mix(height, uBase - 2.6, smoothstep(0.3, 1.0, opening(p, q)));

		// The ball nests in the fluff, and a landing sends one ring outward.
		float d = length(p - uBall.xz);
		// On a smooth sheet the cloud also rises a little to meet the ball, so it never hovers over a trough.
		float seat = uSeat * uContact * smoothstep(uRadius * 3.2, uRadius * 1.0, d);
		height = mix(height, max(height, uBall.y - uRadius * 1.0), seat);
		float dent = smoothstep(uRadius * 2.1, uRadius * 0.7, d) * uContact;
		height = mix(height, min(height, uBall.y - uRadius * 0.86), dent);
		float age = uImpact.z;
		float ring = exp(-pow((length(p - uImpact.xy) - age * 5.5) / 0.55, 2.0));
		height += ring * uImpact.w * max(1.0 - age / 0.9, 0.0) * 0.22;
		return height;
	}
`;

const SKY_VERTEX = /* glsl */ `
	varying vec3 vDir;
	void main() {
		vDir = position;
		vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
		gl_Position = p.xyww;
	}
`;

const SKY_FRAGMENT = /* glsl */ `
	varying vec3 vDir;
	uniform float uFloor;
	uniform vec3 uFloorColor;
	uniform float uVeil;
	uniform vec3 uVeilColor;
	uniform float uCurtain;
	uniform float uHalo;
	uniform float uCells;
	uniform vec4 uFlashSky; // direction toward the strike, power
	${NOISE_GLSL}
	${SKY_GLSL}
	// Heaped cloud: several turns of noise, each rotated so no grid shows through.
	float heaps(vec2 p) {
		mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
		float sum = 0.0;
		float amp = 0.5;
		for (int i = 0; i < 4; i++) {
			sum += amp * vnoise(p);
			p = turn * p * 2.07 + 11.3;
			amp *= 0.5;
		}
		return sum / 0.9375;
	}
	// One storm cell seen from under its own anvil: a dark column of cloud standing between the deck
	// and the ceiling, heaped at the edges and flaring out where it meets the ceiling.
	float cellColumn(float az, float up, float centre, float halfWidth) {
		float reach = halfWidth * (0.7 + 2.4 * smoothstep(0.035, 0.15, up));
		float off = abs(az - centre);
		// The heaped edge is only worked out near the edge.
		if (off > reach + 0.085) return 0.0;
		if (off < reach - 0.12) return 1.0;
		float edge = (heaps(vec2(az * 9.0 + centre * 40.0, up * 13.0)) - 0.5) * 0.16;
		return smoothstep(reach, reach - 0.035, off + edge);
	}
	void main() {
		vec3 dir = normalize(vDir);
		vec3 col = skyColor(dir, 1.0);
		float d = max(dot(dir, uSun), 0.0);

		// A second layer above the seat. Seen from below, its underside runs away to the horizon
		// in rolls and leaves a slit of light between itself and the deck.
		if (uVeil > 0.001) {
			float up = max(dir.y, 0.0);
			vec2 uv = dir.xz / (up + 0.045);
			float rolls = vnoise(vec2(uv.x * 0.35 + 3.0, uv.y * 1.1)) * 0.55 + vnoise(uv * vec2(0.9, 2.6) + 11.0) * 0.3 + vnoise(uv * 4.3 + 5.0) * 0.15;
			// Close to the horizon the rolls are too small to see, so they settle into an even tone.
			float n = mix(0.5, rolls, smoothstep(0.012, 0.07, up));
			float cover = uVeil * smoothstep(0.012, 0.075, dir.y);
			vec3 under = mix(uVeilColor, uZenith, smoothstep(0.08, 0.5, dir.y)) * (0.6 + 0.8 * n);
			// The underside catches the light that comes in through the slit.
			under += uHorizon * 0.07 * (1.0 - smoothstep(0.02, 0.22, dir.y)) * (0.7 + 0.3 * n) * (1.0 - 0.8 * uCells);
			under += uSunColor * pow(d, 9.0) * uBloom * 0.22;
			col = mix(col, under, cover * (0.86 + 0.14 * n));
		}

		// Ice crystals in a thin veil bend the sun into a ring at 22 degrees,
		// with a bright spot level with the sun.
		if (uHalo > 0.001) {
			float x = acos(min(d, 1.0)) - 0.384;
			float ring = x < 0.0 ? exp(-pow(x / 0.007, 2.0)) : exp(-pow(x / 0.034, 2.0));
			vec3 ringColor = mix(vec3(1.0, 0.8, 0.66), vec3(0.86, 0.93, 1.0), smoothstep(0.0, 0.03, x));
			float dog = exp(-pow((dir.y - uSun.y) / 0.024, 2.0)) * exp(-pow((x - 0.012) / 0.03, 2.0));
			col += uHalo * smoothstep(0.0, 0.04, dir.y) * (ringColor * ring * 0.1 + vec3(1.0, 0.9, 0.76) * dog * 0.42);
		}

		// Rain shafts: grey columns hanging from the upper layer far away, leaning with the wind,
		// crossing the slit of light all the way down to the deck. More rain, more of them.
		if (uCurtain > 0.001) {
			float az = atan(dir.x, -dir.z);
			// Each shaft leans its own amount, and broad curtains carry finer streaks inside them.
			float lean = 3.0 + 7.0 * vnoise(vec2(az * 2.3 + 3.0, 1.5));
			float u = az * 6.0 + dir.y * lean;
			float n = vnoise(vec2(u, 0.5)) * 0.58 + vnoise(vec2(u * 2.9 + 9.0, 4.0)) * 0.42;
			float shaft = smoothstep(0.72 - 0.3 * uCurtain, 0.98 - 0.3 * uCurtain, n);
			float band = smoothstep(-0.02, 0.0, dir.y) * (1.0 - smoothstep(0.035, 0.21, dir.y));
			col = mix(col, uVeilColor * 0.8, uCurtain * shaft * band * 0.88);
		}

		// Storm cells stand on the horizon with the slit of light open between them.
		float cells = 0.0;
		if (uCells > 0.001 && dir.y < 0.3) {
			float az = atan(dir.x, -dir.z);
			cells = max(cellColumn(az, dir.y, -0.04, 0.085), max(cellColumn(az, dir.y, 0.37, 0.1), cellColumn(az, dir.y, -0.5, 0.09)));
			cells *= uCells * (1.0 - smoothstep(0.16, 0.28, dir.y));
			if (cells > 0.001) {
				// The body of a cell: heaped cloud, a little paler than the ceiling, shaded in its folds.
				float folds = heaps(vec2(az * 13.0, dir.y * 19.0) + 7.0);
				vec3 body = mix(uLow * 0.75, uLow * 2.1, smoothstep(0.3, 0.75, folds)) * (1.0 - 0.55 * smoothstep(0.03, 0.24, dir.y));
				// The side of a cell that faces the slit's light takes a little of it.
				body += uHorizon * 0.05 * smoothstep(0.45, 0.8, folds) * (1.0 - smoothstep(0.0, 0.12, dir.y));
				col = mix(col, body, cells);
				// Lightning inside a cell lights it from within and shows its folds.
				col += vec3(0.62, 0.68, 1.0) * uFlashSky.w * pow(max(dot(dir, uFlashSky.xyz), 0.0), 170.0) * cells * (0.2 + 1.7 * smoothstep(0.25, 0.8, folds));
			}
		}

		// Lightning far off lifts the sky just above it.
		col += vec3(0.62, 0.68, 1.0) * uFlashSky.w * pow(max(dot(dir, uFlashSky.xyz), 0.0), 60.0) * 0.5 * smoothstep(0.22, 0.0, dir.y) * (1.0 - 0.6 * cells);

		col = mix(col, uFloorColor, uFloor * smoothstep(0.03, -0.1, dir.y));
		gl_FragColor = vec4(col, 1.0);
		#include <tonemapping_fragment>
		#include <colorspace_fragment>
	}
`;

const DECK_VERTEX = /* glsl */ `
	#define OCTAVES 3
	varying vec3 vWorld;
	${NOISE_GLSL}
	${DECK_GLSL}
	void main() {
		vec4 world = modelMatrix * vec4(position, 1.0);
		world.y = deckHeight(world.xz);
		vWorld = world.xyz;
		gl_Position = projectionMatrix * viewMatrix * world;
	}
`;

const deckFragment = (octaves: number): string => /* glsl */ `
	#define OCTAVES ${String(octaves)}
	varying vec3 vWorld;
	uniform vec3 uCrease;
	uniform vec3 uCrest;
	uniform vec3 uDeckSun;
	uniform vec3 uDeckSky;
	uniform vec3 uDepth;
	uniform float uGlow;
	uniform vec3 uRim;
	uniform float uShade;
	uniform float uFog;
	uniform float uHazeDip;
	uniform vec4 uFlash; // x, z, power, radius
	${NOISE_GLSL}
	${SKY_GLSL}
	${DECK_GLSL}
	void main() {
		vec2 p = vWorld.xz;
		float e = 0.19;
		float h = deckHeight(p);
		float hx = deckHeight(p + vec2(e, 0.0));
		float hz = deckHeight(p + vec2(0.0, e));
		vec3 n = normalize(vec3(h - hx, e, h - hz));

		// Puffs toward the sun throw their shade across the ones behind.
		vec2 sunXZ = normalize(uSun.xz);
		float slope = max(uSun.y / length(uSun.xz), 0.22);
		float reach = 1.5;
		float far = smoothstep(8.0, 55.0, length(p - vec2(0.0, 3.0)));
		float blocker = deckHeight(p + sunXZ * reach);
		float selfShade = 1.0 - 0.8 * uShade * smoothstep(-0.1, 0.55, blocker - h - slope * reach);

		// Shadow of the ball, stretched along the low sun.
		float lift = max(uBall.y - uRadius - h, 0.0);
		vec2 centre = uBall.xz - sunXZ / slope * (lift + uRadius * 0.6) * 0.5;
		vec2 dd = p - centre;
		float along = dot(dd, sunXZ) / 2.2;
		float across = dot(dd, vec2(-sunXZ.y, sunXZ.x));
		float ballShade = 1.0 - 0.75 * uShade * smoothstep(uRadius * 1.45, uRadius * 0.35, length(vec2(along, across))) * smoothstep(7.0, 0.0, lift);
		// Under a ceiling there is no cast shadow, only the dimness right under the ball.
		float contact = 1.0 - 0.5 * (1.0 - uShade) * smoothstep(uRadius * 2.0, uRadius * 0.5, length(p - uBall.xz)) * smoothstep(2.5, 0.0, lift);

		vec3 view = vWorld - cameraPosition;
		float towardSun = max(dot(normalize(view), uSun), 0.0);
		float wrap = clamp((dot(n, uSun) + 0.5) / 1.5, 0.0, 1.0);
		float tall = 1.6 * (0.62 + far * 0.4 * uTower) * max(uRough, 0.05) * mix(0.56, 1.0, uFine) + uBillow * 0.9;
		float crest = smoothstep(0.3, 1.0, (h - uBase - swell(p) - far * (1.0 - uTower) * 0.9) / tall);
		// Light comes through the tops: cloud glows where you look toward the sun.
		float glow = pow(towardSun, 5.0) * (0.3 + 0.7 * crest);
		vec3 sunLight = uDeckSun * (1.55 * wrap * selfShade + uGlow * glow) * ballShade;
		vec3 skyLight = uDeckSky * 0.9 * (0.42 + 0.58 * n.y) * contact;
		// Down in the creases you look into the depth of the layer below.
		vec3 body = mix(uCrease, uCrest, smoothstep(0.0, 0.8, crest));
		vec3 col = body * (sunLight * mix(0.25, 1.0, crest) + skyLight);
		// Light coming in level under a ceiling only catches the tops that face it.
		col += uRim * pow(towardSun, 14.0) * smoothstep(0.55, 1.0, crest) * selfShade * (0.35 + 0.65 * wrap);
		// Lightning is inside the deck: it shows most where the cloud is thin.
		vec2 toFlash = p - uFlash.xy;
		vec3 flash = vec3(0.62, 0.68, 1.0) * uFlash.z * exp(-dot(toFlash, toFlash) / (uFlash.w * uFlash.w));
		col += flash * (1.3 - 0.7 * crest);

		// Distance dissolves the deck into the haze at the horizon.
		float fog = 1.0 - exp(-pow(length(view) * uFog, 1.5));
		vec3 haze = skyColor(normalize(vec3(view.x, uHazeDip * length(view.xz), view.z)), 0.3);
		col = mix(col, haze, fog) + flash * 0.45 * fog;

		// Through a gap you look down a long way. The ray is followed to a level far below the deck,
		// where a few small clouds drift over blue air, so the depth moves as depth does.
		if (uGap > 0.001) {
			float open = opening(p, p + vec2(uTime * 0.2, uTime * 0.05));
			// The cloud feathers out into the gap rather than ending at a wall.
			float gap = smoothstep(0.04, 0.42, open + (vnoise(p * 0.7 + 4.0) - 0.5) * 0.34 * smoothstep(0.0, 0.08, open));
			if (gap > 0.001) {
				vec3 ray = normalize(view);
				float fall = 60.0 / max(-ray.y, 0.05);
				vec2 under = p + ray.xz * fall + vec2(uTime * 0.2, uTime * 0.05) * 0.5;
				float below = smoothstep(0.44, 0.7, vnoise(under * 0.022 + 7.0) * 0.62 + vnoise(under * 0.06 + 1.0) * 0.38);
				// Looking nearly level, the lower clouds are too far and too foreshortened to tell apart.
				below *= smoothstep(0.045, 0.14, -ray.y);
				float murk = 1.0 - exp(-(length(view) + fall) * 0.003);
				vec3 air = mix(uDepth, mix(uMid, uLow, 0.42), murk);
				air = mix(air, mix(uCrest, uLow, 0.25) * 0.9, below * 0.72 * (1.0 - 0.5 * murk));
				col = mix(col, air * ballShade, gap);
			}
		}

		gl_FragColor = vec4(col, 1.0);
		#include <tonemapping_fragment>
		#include <colorspace_fragment>
	}
`;

/** Wraps the artwork around the ball twice, front and back, on its own blue. */
function makeBallTexture(image: HTMLImageElement, renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
	const canvas = document.createElement('canvas');
	canvas.width = 2048;
	canvas.height = 1024;
	const ctx = canvas.getContext('2d');
	if (ctx) {
		ctx.fillStyle = '#2799c4';
		ctx.fillRect(0, 0, canvas.width, canvas.height);

		const stamp = document.createElement('canvas');
		stamp.width = 840;
		stamp.height = 840;
		const s = stamp.getContext('2d');
		if (s) {
			s.drawImage(image, 0, 0, stamp.width, stamp.height);
			const fade = s.createRadialGradient(420, 420, 290, 420, 420, 420);
			fade.addColorStop(0, 'rgba(0, 0, 0, 1)');
			fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
			s.globalCompositeOperation = 'destination-in';
			s.fillStyle = fade;
			s.fillRect(0, 0, stamp.width, stamp.height);
			for (const u of [0.25, 0.75]) {
				ctx.drawImage(stamp, u * canvas.width - 420, canvas.height / 2 - 420);
			}
		}
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
	return texture;
}

const ICE_VERTEX = /* glsl */ `
	uniform float uTime;
	uniform float uPixel;
	attribute float aSeed;
	varying float vTwinkle;
	void main() {
		vec3 p = position;
		p.y = mod(p.y - uTime * 0.12 * (0.5 + aSeed) - 2.5, 6.5) + 2.5;
		p.x += sin(uTime * 0.3 + aSeed * 40.0) * 0.3;
		gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
		// Each crystal only catches the sun for a moment as it turns.
		vTwinkle = pow(0.5 + 0.5 * sin(uTime * (1.5 + aSeed * 3.0) + aSeed * 90.0), 12.0);
		// None in the top of the frame, where the name and the links are: a glint behind a letter is noise.
		vTwinkle *= 1.0 - smoothstep(0.3, 0.5, gl_Position.y / gl_Position.w);
		gl_PointSize = uPixel * (1.2 + 1.8 * aSeed);
	}
`;

const ICE_FRAGMENT = /* glsl */ `
	uniform float uIce;
	varying float vTwinkle;
	void main() {
		float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
		gl_FragColor = vec4(vec3(1.0, 0.98, 0.95) * a * vTwinkle * uIce * 1.6, 1.0);
		#include <tonemapping_fragment>
		#include <colorspace_fragment>
	}
`;

export interface Scene {
	/** Changes the weather. The sky turns over a couple of seconds unless `immediate` is set. */
	setLook(look: Look, immediate?: boolean): void;
	dispose(): void;
}

const color = (rgb: readonly [number, number, number]): THREE.Color => new THREE.Color(rgb[0], rgb[1], rgb[2]);

export function startScene(canvas: HTMLCanvasElement, image: HTMLImageElement, initialLook: Look): Scene {
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const coarse = window.matchMedia('(pointer: coarse)').matches;

	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = initialLook.exposure;

	let look = initialLook;
	let lookFrom = initialLook;
	let lookTo = initialLook;
	let lookProgress = 1;

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 500);
	const lookAt = new THREE.Vector3(0, 3.9, 0);
	const cameraHome = new THREE.Vector3(0, 4.6, 13.5);

	// The sky's colours are shared by the sky itself, the haze the deck fades into
	// and the reflection map on the ball.
	const skyUniforms = {
		uSun: { value: SUN },
		uHorizon: { value: new THREE.Color() },
		uLow: { value: new THREE.Color() },
		uMid: { value: new THREE.Color() },
		uZenith: { value: new THREE.Color() },
		uSunColor: { value: new THREE.Color() },
		uHazeHeight: { value: 1 },
		uDisc: { value: 1 },
		uBloom: { value: 1 },
	};
	const veilUniforms = {
		uFloorColor: { value: new THREE.Color() },
		uVeil: { value: 0 },
		uVeilColor: { value: new THREE.Color() },
		uCurtain: { value: 0 },
		uHalo: { value: 0 },
		uCells: { value: 0 },
		uFlashSky: { value: new THREE.Vector4(0, 0, -1, 0) },
	};
	const sky = new THREE.Mesh(
		new THREE.SphereGeometry(1, 48, 24),
		new THREE.ShaderMaterial({
			uniforms: { ...skyUniforms, ...veilUniforms, uFloor: { value: 0 } },
			vertexShader: SKY_VERTEX,
			fragmentShader: SKY_FRAGMENT,
			side: THREE.BackSide,
			depthWrite: false,
			depthTest: false,
		}),
	);
	sky.frustumCulled = false;
	sky.renderOrder = -1;
	scene.add(sky);

	const deckUniforms = {
		...skyUniforms,
		uRough: { value: 1 },
		uTower: { value: 1 },
		uFine: { value: 1 },
		uBillow: { value: 0 },
		uSeat: { value: 0 },
		uHazeDip: { value: 0.035 },
		uCrease: { value: new THREE.Color() },
		uCrest: { value: new THREE.Color() },
		uDeckSun: { value: new THREE.Color() },
		uDeckSky: { value: new THREE.Color() },
		uGap: { value: 0 },
		uDepth: { value: new THREE.Color() },
		uGlow: { value: 1 },
		uRim: { value: new THREE.Color() },
		uShade: { value: 1 },
		uFog: { value: 0.019 },
		uFlash: { value: new THREE.Vector4(0, -60, 0, 12) },
		uTime: { value: 0 },
		uBase: { value: BASE },
		uRadius: { value: RADIUS },
		uContact: { value: 0 },
		uBall: { value: new THREE.Vector3(0, 30, 4) },
		uImpact: { value: new THREE.Vector4(0, 0, 10, 0) },
	};
	// The deck's vertices crowd toward the camera, where the puffs need the detail.
	const deckGeometry = new THREE.PlaneGeometry(2, 2, 320, 260);
	const deckPositions = deckGeometry.attributes.position;
	if (deckPositions) {
		for (let i = 0; i < deckPositions.count; i++) {
			const u = deckPositions.getX(i);
			const v = (deckPositions.getY(i) + 1) / 2;
			deckPositions.setXYZ(i, Math.sign(u) * Math.abs(u) ** 1.8 * 190, 0, 16 - v ** 1.9 * 270);
		}
	}
	// Draw the rows nearest the camera first, so the puffs in front hide the ones behind
	// before their (expensive) shading is ever run.
	const deckIndex = deckGeometry.index;
	if (deckIndex) {
		const triangles = deckIndex.array;
		for (let a = 0, b = triangles.length - 3; a < b; a += 3, b -= 3) {
			for (let k = 0; k < 3; k++) {
				const swap = triangles[a + k] as number;
				triangles[a + k] = triangles[b + k] as number;
				triangles[b + k] = swap;
			}
		}
	}
	const deck = new THREE.Mesh(
		deckGeometry,
		new THREE.ShaderMaterial({
			uniforms: deckUniforms,
			vertexShader: DECK_VERTEX,
			fragmentShader: deckFragment(coarse ? 3 : 4),
		}),
	);
	deck.frustumCulled = false;
	scene.add(deck);

	const ballMaterial = new THREE.MeshPhysicalMaterial({
		map: makeBallTexture(image, renderer),
		roughness: 0.3,
		metalness: 0,
		clearcoat: 1,
		clearcoatRoughness: 0.18,
	});
	const ball = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 64, 48), ballMaterial);
	scene.add(ball);

	const sunLight = new THREE.DirectionalLight(new THREE.Color(1, 0.72, 0.46), 4.2);
	sunLight.position.copy(SUN).multiplyScalar(20);
	scene.add(sunLight);
	const fillLight = new THREE.HemisphereLight(new THREE.Color(0.6, 0.72, 1), new THREE.Color(1, 0.93, 0.86), 1.25);
	scene.add(fillLight);
	// The clouds in front of the ball bounce light back onto the side we see.
	const bounce = new THREE.DirectionalLight(new THREE.Color(0.9, 0.93, 1), 1.5);
	bounce.position.set(-6, 9, 10);
	scene.add(bounce);

	// Ice crystals in the air: only there when it snows below.
	const iceCount = coarse ? 90 : 160;
	const icePositions = new Float32Array(iceCount * 3);
	const iceSeeds = new Float32Array(iceCount);
	for (let i = 0; i < iceCount; i++) {
		icePositions[i * 3] = (Math.random() - 0.5) * 20;
		icePositions[i * 3 + 1] = 2.5 + Math.random() * 6.5;
		icePositions[i * 3 + 2] = -7 + Math.random() * 16;
		iceSeeds[i] = Math.random();
	}
	const iceGeometry = new THREE.BufferGeometry();
	iceGeometry.setAttribute('position', new THREE.BufferAttribute(icePositions, 3));
	iceGeometry.setAttribute('aSeed', new THREE.BufferAttribute(iceSeeds, 1));
	const iceUniforms = { uTime: { value: 3.7 }, uPixel: { value: 1 }, uIce: { value: 0 } };
	const ice = new THREE.Points(
		iceGeometry,
		new THREE.ShaderMaterial({
			uniforms: iceUniforms,
			vertexShader: ICE_VERTEX,
			fragmentShader: ICE_FRAGMENT,
			blending: THREE.AdditiveBlending,
			transparent: true,
			depthWrite: false,
		}),
	);
	ice.frustumCulled = false;
	ice.visible = false;
	scene.add(ice);

	// Reflections on the ball come from the same sky it sits under.
	const pmrem = new THREE.PMREMGenerator(renderer);
	const envScene = new THREE.Scene();
	const envSky = new THREE.Mesh(
		sky.geometry,
		new THREE.ShaderMaterial({
			uniforms: { ...skyUniforms, ...veilUniforms, uFlashSky: { value: new THREE.Vector4(0, 0, -1, 0) }, uFloor: { value: 1 } },
			vertexShader: SKY_VERTEX,
			fragmentShader: SKY_FRAGMENT,
			side: THREE.BackSide,
			depthWrite: false,
			depthTest: false,
		}),
	);
	envSky.frustumCulled = false;
	envScene.add(envSky);
	let environment: THREE.WebGLRenderTarget | null = null;
	function bakeReflections(): void {
		const next = pmrem.fromScene(envScene, 0.02);
		scene.environment = next.texture;
		environment?.dispose();
		environment = next;
	}

	/** Pushes a look into every shader and light that depends on the weather. */
	function applyLook(next: Look): void {
		look = next;
		skyUniforms.uHorizon.value.copy(color(next.horizon));
		skyUniforms.uLow.value.copy(color(next.low));
		skyUniforms.uMid.value.copy(color(next.mid));
		skyUniforms.uZenith.value.copy(color(next.zenith));
		skyUniforms.uSunColor.value.copy(color(next.sunColor));
		skyUniforms.uHazeHeight.value = next.hazeHeight;
		skyUniforms.uDisc.value = next.disc;
		skyUniforms.uBloom.value = next.bloom;
		veilUniforms.uVeil.value = next.veil;
		veilUniforms.uVeilColor.value.copy(color(next.veilColor));
		veilUniforms.uCurtain.value = next.curtains;
		veilUniforms.uHalo.value = next.halo;
		// What the ball reflects from below is the deck's own tops.
		veilUniforms.uFloorColor.value.copy(color(next.crest)).lerp(color(next.crease), 0.45);
		deckUniforms.uRough.value = next.rough;
		deckUniforms.uTower.value = next.tower;
		deckUniforms.uFine.value = next.fine;
		deckUniforms.uBillow.value = next.billow;
		// Only the smooth sheets need it; the heaped decks are left exactly as they were.
		deckUniforms.uSeat.value = Math.min(1, next.billow * 4);
		veilUniforms.uCells.value = next.cells;
		deckUniforms.uHazeDip.value = next.hazeDip;
		// Whatever the deck is made of, its tops stay at the same height: the seat and the ball
		// do not move when the weather does.
		deckUniforms.uBase.value = BASE + TOPS - (0.772 * (1 + 0.79 * next.fine) * next.rough + 0.8 * next.billow);
		deckUniforms.uGap.value = next.gap;
		deckUniforms.uDepth.value.copy(color(next.depth));
		deckUniforms.uCrease.value.copy(color(next.crease));
		deckUniforms.uCrest.value.copy(color(next.crest));
		deckUniforms.uDeckSun.value.copy(color(next.deckSun));
		deckUniforms.uDeckSky.value.copy(color(next.deckSky));
		deckUniforms.uGlow.value = next.glow;
		deckUniforms.uRim.value.copy(color(next.rim));
		deckUniforms.uShade.value = next.shade;
		deckUniforms.uFog.value = next.fog;
		sunLight.color.copy(color(next.key));
		sunLight.intensity = next.keyPower;
		fillLight.intensity = next.fill;
		bounce.intensity = next.bounce;
		scene.environmentIntensity = next.reflections;
		renderer.toneMappingExposure = next.exposure;
		iceUniforms.uIce.value = next.ice;
		ice.visible = next.ice > 0.01;
	}
	applyLook(initialLook);
	bakeReflections();

	// --- state -----------------------------------------------------------------
	const position = new THREE.Vector3(0, reducedMotion ? 0 : 9, 4);
	const velocity = new THREE.Vector3();
	const target = new THREE.Vector2(0, 4);
	const spinAxis = new THREE.Vector3(1, 0, 0);
	let spinSpeed = 0;
	let restTime = 0;
	let bounds = { x: 5, zNear: 6.5, zFar: -2.5 };

	const pointer = { ndc: new THREE.Vector2(), speed: new THREE.Vector2(), active: false, movedAt: 0, seenAt: 0 };
	const raycaster = new THREE.Raycaster();
	const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(BASE + 1.4));
	const hit = new THREE.Vector3();
	const tmp = new THREE.Vector3();
	const tmpQuat = new THREE.Quaternion();
	const faceFront = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.1, 0, 0));
	const faceBack = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.1, Math.PI, 0));
	let kickCooldown = 0;

	// The ball rests on the tops of the puffs.
	const ground = (x: number, z: number): number => BASE + swell(x, z) + TOPS + RADIUS * 0.9;

	// Lightning: one soft glow inside the far deck, sometimes with a weaker echo, then a long pause.
	// Never more than two pulses a second, and none at all with reduced motion.
	const strike = { age: 10, peak: 0, echo: -1, wait: 2.5 + Math.random() * 2.5 };
	const flashDirection = new THREE.Vector3();
	const pulse = (t: number): number => (t < 0 ? 0 : t < 0.07 ? t / 0.07 : Math.exp(-(t - 0.07) / 0.28));
	function placeStrike(x: number, z: number, radius: number): void {
		deckUniforms.uFlash.value.set(x, z, 0, radius);
		flashDirection.set(x - cameraHome.x, 0.4, z - cameraHome.z).normalize();
		veilUniforms.uFlashSky.value.set(flashDirection.x, flashDirection.y, flashDirection.z, 0);
	}
	/** A strike inside one of the cells on the horizon: the cell glows, and so does the deck at its foot. */
	function strikeCell(bearing: number): void {
		deckUniforms.uFlash.value.set(Math.sin(bearing) * 95, -Math.cos(bearing) * 95 + cameraHome.z, 0, 16);
		flashDirection.set(Math.sin(bearing), 0.06, -Math.cos(bearing)).normalize();
		veilUniforms.uFlashSky.value.set(flashDirection.x, flashDirection.y, flashDirection.z, 0);
	}
	function lightning(dt: number): void {
		let power = 0;
		if (look.flash > 0.01) {
			if (reducedMotion) {
				// A storm cell that stays quietly lit from inside.
				if (strike.peak === 0) {
					strikeCell(CELLS[0] ?? 0);
					strike.peak = 1;
				}
				power = 0.45;
			} else {
				strike.wait -= dt;
				strike.age += dt;
				if (strike.wait <= 0) {
					// Most strikes are inside one of the cells on the horizon; the rest are in the deck.
					const cell = CELLS[Math.floor(Math.random() * CELLS.length)];
					if (cell !== undefined && Math.random() < 0.6) strikeCell(cell + (Math.random() - 0.5) * 0.06);
					else placeStrike((Math.random() - 0.5) * 80, -24 - Math.random() * 52, 9 + Math.random() * 8);
					strike.age = 0;
					strike.peak = 0.55 + Math.random() * 0.45;
					strike.echo = Math.random() < 0.4 ? 0.2 + Math.random() * 0.12 : -1;
					strike.wait = 4 + Math.random() * 7;
				}
				power = strike.peak * (pulse(strike.age) + (strike.echo > 0 ? 0.6 * pulse(strike.age - strike.echo) : 0));
			}
		}
		deckUniforms.uFlash.value.z = power * look.flash * 1.4;
		veilUniforms.uFlashSky.value.w = power * look.flash;
	}

	function resize(): void {
		const width = canvas.clientWidth;
		const height = canvas.clientHeight;
		const narrow = width / Math.max(height, 1) < 0.85;
		renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
		renderer.setSize(width, height, false);
		iceUniforms.uPixel.value = renderer.getPixelRatio();
		camera.aspect = width / Math.max(height, 1);
		camera.fov = narrow ? 50 : 38;
		cameraHome.set(0, narrow ? 4.9 : 4.6, narrow ? 15 : 13.5);
		camera.position.copy(cameraHome);
		camera.lookAt(lookAt);
		camera.updateProjectionMatrix();
		// Keep the ball inside what the camera can see at its own depth.
		const distance = cameraHome.z - 4;
		const halfWidth = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distance * camera.aspect;
		bounds = { x: Math.max(1.2, halfWidth - RADIUS * 1.2), zNear: 6.5, zFar: narrow ? -1 : -2.5 };
	}

	function aim(): void {
		raycaster.setFromCamera(pointer.ndc, camera);
		if (raycaster.ray.intersectPlane(floor, hit)) {
			target.set(THREE.MathUtils.clamp(hit.x, -bounds.x, bounds.x), THREE.MathUtils.clamp(hit.z, bounds.zFar, bounds.zNear));
		}
	}

	function onPointerMove(event: PointerEvent): void {
		const rect = canvas.getBoundingClientRect();
		const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
		const y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
		const now = performance.now();
		const elapsed = Math.max(8, now - pointer.movedAt) / 1000;
		if (pointer.active) {
			pointer.speed.x = pointer.speed.x * 0.6 + ((x - pointer.ndc.x) / elapsed) * 0.4;
			pointer.speed.y = pointer.speed.y * 0.6 + ((y - pointer.ndc.y) / elapsed) * 0.4;
		}
		pointer.ndc.set(x, y);
		pointer.active = true;
		pointer.movedAt = now;
		pointer.seenAt = now;
		aim();
	}

	function onPointerDown(event: PointerEvent): void {
		if (event.target instanceof Element && event.target.closest('a, button')) return;
		onPointerMove(event);
		// A click or tap makes the ball jump toward where you pressed.
		velocity.x += THREE.MathUtils.clamp((target.x - position.x) * 2.2, -9, 9);
		velocity.z += THREE.MathUtils.clamp((target.y - position.z) * 2.2, -9, 9);
		if (position.y - ground(position.x, position.z) < 0.3) velocity.y = 8.6;
		kickCooldown = 0.25;
	}

	function onPointerGone(): void {
		pointer.active = false;
		pointer.speed.set(0, 0);
	}

	function step(dt: number): void {
		const floorY = ground(position.x, position.z);
		const grounded = position.y <= floorY + 0.002 && Math.abs(velocity.y) < 0.4;

		// Follow: a spring pulls the ball toward the point under the pointer.
		const pull = grounded ? 15 : 6;
		velocity.x += (target.x - position.x) * pull * dt;
		velocity.z += (target.y - position.z) * pull * dt;
		const drag = Math.exp(-(grounded ? 5.2 : 1.1) * dt);
		velocity.x *= drag;
		velocity.z *= drag;

		// Knock: a fast pointer passing over the ball sends it flying that way.
		kickCooldown -= dt;
		if (pointer.active && kickCooldown <= 0) {
			tmp.copy(position).project(camera);
			const dx = (tmp.x - pointer.ndc.x) * camera.aspect;
			const dy = tmp.y - pointer.ndc.y;
			const swipe = Math.hypot(pointer.speed.x * camera.aspect, pointer.speed.y);
			if (Math.hypot(dx, dy) < 0.16 && swipe > 1.6) {
				const power = THREE.MathUtils.clamp(swipe * 1.6, 4, 12);
				velocity.x += Math.sign(pointer.speed.x) * power * Math.min(1, Math.abs(pointer.speed.x) / swipe + 0.2);
				velocity.z += -pointer.speed.y * 1.4;
				velocity.y = Math.max(velocity.y, 5.5 + power * 0.25);
				kickCooldown = 0.35;
			}
		}

		velocity.y -= GRAVITY * dt;
		position.addScaledVector(velocity, dt);

		if (Math.abs(position.x) > bounds.x) {
			position.x = Math.sign(position.x) * bounds.x;
			velocity.x *= -0.5;
		}
		if (position.z > bounds.zNear || position.z < bounds.zFar) {
			position.z = THREE.MathUtils.clamp(position.z, bounds.zFar, bounds.zNear);
			velocity.z *= -0.5;
		}

		const landY = ground(position.x, position.z);
		if (position.y < landY) {
			position.y = landY;
			if (velocity.y < 0) {
				const impact = -velocity.y;
				velocity.y = impact < 2.2 ? 0 : impact * 0.4;
				if (impact > 3.5 && !reducedMotion) {
					deckUniforms.uImpact.value.set(position.x, position.z, 0, Math.min(1, impact / 9));
				}
			}
		}

		// Rolling: the ball turns exactly as far as it travels.
		const speed = Math.hypot(velocity.x, velocity.z);
		if (grounded && speed > 0.02) {
			spinAxis.set(velocity.z, 0, -velocity.x).normalize();
			spinSpeed = speed / RADIUS;
		} else if (!grounded) {
			spinSpeed *= Math.exp(-0.3 * dt);
		} else {
			spinSpeed = 0;
		}
		if (spinSpeed > 0) {
			tmpQuat.setFromAxisAngle(spinAxis, spinSpeed * dt);
			ball.quaternion.premultiply(tmpQuat);
		}

		// At rest the ball turns its nearer print toward the camera.
		restTime = grounded && speed < 0.35 ? restTime + dt : 0;
		if (restTime > 0.35) {
			const goal = Math.abs(ball.quaternion.dot(faceFront)) >= Math.abs(ball.quaternion.dot(faceBack)) ? faceFront : faceBack;
			ball.quaternion.slerp(goal, 1 - Math.exp(-3.2 * dt));
		}

	}

	let frame = 0;
	let last = 0;
	function tick(now: number): void {
		const elapsed = Math.min(0.05, (now - last) / 1000 || 0);
		last = now;
		if (now - pointer.movedAt > 90) pointer.speed.multiplyScalar(0.5);
		if (pointer.active && now - pointer.seenAt > 4000) onPointerGone();

		const steps = Math.max(1, Math.ceil(elapsed / (1 / 120)));
		for (let i = 0; i < steps; i++) step(elapsed / steps);

		ball.position.copy(position);
		const above = position.y - ground(position.x, position.z);
		deckUniforms.uBall.value.copy(position);
		deckUniforms.uContact.value = THREE.MathUtils.clamp(1 - above / (RADIUS * 1.2), 0, 1);
		deckUniforms.uImpact.value.z += elapsed;

		// The weather turns over a couple of seconds; the reflections follow it.
		if (lookProgress < 1) {
			const before = Math.floor(lookProgress * 8);
			lookProgress = Math.min(1, lookProgress + elapsed / 2.4);
			const t = lookProgress * lookProgress * (3 - 2 * lookProgress);
			applyLook(lookProgress >= 1 ? lookTo : mixLooks(lookFrom, lookTo, t));
			if (lookProgress >= 1 || Math.floor(lookProgress * 8) !== before) bakeReflections();
		}
		lightning(elapsed);

		if (!reducedMotion) {
			deckUniforms.uTime.value += elapsed * look.drift;
			iceUniforms.uTime.value += elapsed;
			// The view leans a little with the pointer, like turning your head at a window.
			const leanX = pointer.active ? pointer.ndc.x * 0.55 : 0;
			const leanY = pointer.active ? pointer.ndc.y * 0.18 : 0;
			camera.position.x += (cameraHome.x + leanX - camera.position.x) * Math.min(1, elapsed * 2.5);
			camera.position.y += (cameraHome.y + leanY - camera.position.y) * Math.min(1, elapsed * 2.5);
			camera.lookAt(lookAt);
		}

		renderer.render(scene, camera);
		frame = requestAnimationFrame(tick);
	}

	function onVisibility(): void {
		cancelAnimationFrame(frame);
		if (!document.hidden) {
			last = performance.now();
			frame = requestAnimationFrame(tick);
		}
	}

	resize();
	if (reducedMotion) position.y = ground(position.x, position.z);
	ball.quaternion.copy(faceFront);

	window.addEventListener('resize', resize);
	window.addEventListener('pointermove', onPointerMove);
	window.addEventListener('pointerdown', onPointerDown);
	document.documentElement.addEventListener('pointerleave', onPointerGone);
	window.addEventListener('blur', onPointerGone);
	document.addEventListener('visibilitychange', onVisibility);
	last = performance.now();
	frame = requestAnimationFrame(tick);

	return {
		setLook(next: Look, immediate = false): void {
			strike.peak = 0;
			strike.age = 10;
			if (immediate || reducedMotion) {
				lookTo = next;
				lookProgress = 1;
				applyLook(next);
				bakeReflections();
				return;
			}
			lookFrom = look;
			lookTo = next;
			lookProgress = 0;
		},
		dispose(): void {
			cancelAnimationFrame(frame);
			window.removeEventListener('resize', resize);
			window.removeEventListener('pointermove', onPointerMove);
			window.removeEventListener('pointerdown', onPointerDown);
			document.documentElement.removeEventListener('pointerleave', onPointerGone);
			window.removeEventListener('blur', onPointerGone);
			document.removeEventListener('visibilitychange', onVisibility);
			environment?.dispose();
			pmrem.dispose();
			renderer.dispose();
		},
	};
}
