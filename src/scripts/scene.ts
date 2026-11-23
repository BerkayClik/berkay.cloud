// The landing page scene: a sea of clouds in late-afternoon light and one ball on it.
// The ball rolls after the pointer across the cloud deck, jumps on a click or tap,
// and gets knocked away when the pointer sweeps through it.

import * as THREE from 'three';

const RADIUS = 0.72;
const BASE = 1.0; // resting height of the cloud deck under the play area
const GRAVITY = 24;
const SUN = new THREE.Vector3(0.2075, 0.0663, -0.976).normalize();

/** The slow swell of the deck. Written with sines so the physics can follow the same surface. */
function swell(x: number, z: number): number {
	return 0.28 * Math.sin(x * 0.21 + 1.3) + 0.22 * Math.sin(z * 0.17 - 0.6) + 0.16 * Math.sin((x + z) * 0.11 + 2.1);
}

const SKY_GLSL = /* glsl */ `
	uniform vec3 uSun;
	vec3 skyColor(vec3 dir, float glare) {
		float h = clamp(dir.y, -0.2, 1.0);
		vec3 horizon = vec3(1.0, 0.62, 0.33);
		vec3 low = vec3(0.52, 0.56, 0.86);
		vec3 mid = vec3(0.035, 0.14, 0.56);
		vec3 zenith = vec3(0.008, 0.04, 0.24);
		vec3 col = mix(horizon, low, smoothstep(0.0, 0.04, h));
		col = mix(col, mid, smoothstep(0.025, 0.105, h));
		col = mix(col, zenith, smoothstep(0.12, 0.55, h));
		float d = max(dot(normalize(dir), uSun), 0.0);
		col += vec3(1.0, 0.56, 0.24) * (pow(d, 18.0) * 0.13 + pow(d, 110.0) * 0.5 * glare + pow(d, 1300.0) * 22.0 * glare);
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
	float deckHeight(vec2 p) {
		vec2 q = p + vec2(uTime * 0.2, uTime * 0.05);
		vec2 w = q + 0.9 * vec2(vnoise(q * 0.13 + 3.1), vnoise(q * 0.13 + 7.7));
		float h = 0.0;
		float amp = 1.5;
		float freq = 0.3;
		float fine = smoothstep(5.0, 26.0, length(p - cameraPosition.xz));
		for (int i = 0; i < OCTAVES; i++) {
			h += amp * dome(w * freq) * (i > 1 ? fine : 1.0);
			amp *= 0.47;
			freq *= 2.13;
			w += 17.3;
		}
		// Far from the ball the same puffs pile up into towers.
		float far = smoothstep(8.0, 55.0, length(p - vec2(0.0, 3.0)));
		float mass = smoothstep(0.38, 0.8, vnoise(q * 0.024 + 20.0));
		float height = uBase + swell(p) + h * (0.62 + far * (0.4 + 0.9 * mass)) + far * mass * 0.5;

		// The ball nests in the fluff, and a landing sends one ring outward.
		float d = length(p - uBall.xz);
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
	${SKY_GLSL}
	void main() {
		vec3 dir = normalize(vDir);
		vec3 col = mix(skyColor(dir, 1.0), vec3(0.78, 0.80, 0.92), uFloor * smoothstep(0.03, -0.1, dir.y));
		gl_FragColor = vec4(col, 1.0);
		#include <tonemapping_fragment>
		#include <colorspace_fragment>
	}
`;

const DECK_VERTEX = /* glsl */ `
	#define OCTAVES 3
	varying vec3 vWorld;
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
		float selfShade = 1.0 - 0.8 * smoothstep(-0.1, 0.55, blocker - h - slope * reach);

		// Shadow of the ball, stretched along the low sun.
		float lift = max(uBall.y - uRadius - h, 0.0);
		vec2 centre = uBall.xz - sunXZ / slope * (lift + uRadius * 0.6) * 0.5;
		vec2 dd = p - centre;
		float along = dot(dd, sunXZ) / 2.2;
		float across = dot(dd, vec2(-sunXZ.y, sunXZ.x));
		float ballShade = 1.0 - 0.75 * smoothstep(uRadius * 1.45, uRadius * 0.35, length(vec2(along, across))) * smoothstep(7.0, 0.0, lift);

		vec3 view = vWorld - cameraPosition;
		float towardSun = max(dot(normalize(view), uSun), 0.0);
		float wrap = clamp((dot(n, uSun) + 0.5) / 1.5, 0.0, 1.0);
		float crest = smoothstep(0.3, 1.0, (h - uBase - swell(p)) / (1.6 * (0.62 + far * 0.4)));
		// Light comes through the tops: cloud glows where you look toward the sun.
		float glow = pow(towardSun, 5.0) * (0.3 + 0.7 * crest);
		vec3 sunLight = vec3(1.0, 0.68, 0.40) * (1.55 * wrap * selfShade + 1.0 * glow) * ballShade;
		vec3 skyLight = vec3(0.22, 0.31, 0.78) * 0.9 * (0.42 + 0.58 * n.y);
		// Down in the creases you look into the blue depth of the layer below.
		vec3 body = mix(vec3(0.33, 0.40, 0.76), vec3(0.98, 0.96, 0.95), smoothstep(0.0, 0.8, crest));
		vec3 col = body * (sunLight * mix(0.25, 1.0, crest) + skyLight);

		// Distance dissolves the deck into the horizon haze.
		float fog = 1.0 - exp(-pow(length(view) * 0.019, 1.5));
		vec3 haze = skyColor(normalize(vec3(view.x, 0.035 * length(view.xz), view.z)), 0.3);
		col = mix(col, haze, fog);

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

export function startScene(canvas: HTMLCanvasElement, image: HTMLImageElement): () => void {
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const coarse = window.matchMedia('(pointer: coarse)').matches;

	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 0.8;

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 500);
	const lookAt = new THREE.Vector3(0, 3.9, 0);
	const cameraHome = new THREE.Vector3(0, 4.6, 13.5);

	const sunUniform = { value: SUN };
	const sky = new THREE.Mesh(
		new THREE.SphereGeometry(1, 32, 16),
		new THREE.ShaderMaterial({
			uniforms: { uSun: sunUniform, uFloor: { value: 0 } },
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
		uSun: sunUniform,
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
	scene.add(new THREE.HemisphereLight(new THREE.Color(0.6, 0.72, 1), new THREE.Color(1, 0.93, 0.86), 1.25));
	// The clouds in front of the ball bounce light back onto the side we see.
	const bounce = new THREE.DirectionalLight(new THREE.Color(0.9, 0.93, 1), 1.5);
	bounce.position.set(-6, 9, 10);
	scene.add(bounce);

	// Reflections on the ball come from the same sky it sits under.
	const pmrem = new THREE.PMREMGenerator(renderer);
	const envScene = new THREE.Scene();
	const envSky = sky.clone();
	envSky.material = sky.material.clone();
	envSky.material.uniforms.uSun = sunUniform;
	envSky.material.uniforms.uFloor = { value: 1 };
	envScene.add(envSky);
	const environment = pmrem.fromScene(envScene, 0.02);
	scene.environment = environment.texture;
	scene.environmentIntensity = 0.8;
	pmrem.dispose();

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

	const ground = (x: number, z: number): number => BASE + swell(x, z) + 1.38 + RADIUS * 0.9;

	function resize(): void {
		const width = canvas.clientWidth;
		const height = canvas.clientHeight;
		const narrow = width / Math.max(height, 1) < 0.85;
		renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
		renderer.setSize(width, height, false);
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
		if (!reducedMotion) {
			deckUniforms.uTime.value += elapsed;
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

	return () => {
		cancelAnimationFrame(frame);
		window.removeEventListener('resize', resize);
		window.removeEventListener('pointermove', onPointerMove);
		window.removeEventListener('pointerdown', onPointerDown);
		document.documentElement.removeEventListener('pointerleave', onPointerGone);
		window.removeEventListener('blur', onPointerGone);
		document.removeEventListener('visibilitychange', onVisibility);
		environment.dispose();
		renderer.dispose();
	};
}
