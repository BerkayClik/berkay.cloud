#!/usr/bin/env node
// Captures every sky at desktop and phone size, through Chrome's DevTools protocol.
//
//   node scripts/sky-shots.mjs [base URL] [output folder] [--motion] [--png] [--only=storm,light-rain]
//
// Needs the site running (`npm run worker`) and Google Chrome installed. No dependencies.
// Shots are taken with "reduce motion" on unless --motion is given, so they are repeatable.

import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const base = args[0] ?? 'http://127.0.0.1:8787';
const out = args[1] ?? 'docs/weather-sky';
const motion = flags.includes('--motion');
const png = flags.includes('--png');
const only = flags.find((f) => f.startsWith('--only='))?.slice(7).split(',');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const SKIES = [
	{ name: 'clear', query: '?sky=clear' },
	{ name: 'cloudy', query: '?sky=cloudy' },
	{ name: 'overcast', query: '?sky=overcast' },
	{ name: 'fog', query: '?sky=fog' },
	{ name: 'light-rain', query: '?sky=rain&amount=0.5' },
	{ name: 'rain', query: '?sky=rain' },
	{ name: 'snow', query: '?sky=snow' },
	{ name: 'storm', query: '?sky=storm' },
	// The real thing: whatever the weather is where this machine seems to be.
	{ name: 'live', query: '' },
].filter((sky) => !only || only.includes(sky.name));
const DEVICES = [
	{ name: 'desktop', width: 1440, height: 900, scale: 1, mobile: false },
	{ name: 'phone', width: 390, height: 844, scale: 2, mobile: true },
];

const profile = await mkdtemp(join(tmpdir(), 'sky-shots-'));
const port = 9300 + Math.floor(Math.random() * 500);
const browser = spawn(
	chrome,
	['--headless=new', '--use-angle=metal', '--enable-gpu', '--hide-scrollbars', `--user-data-dir=${profile}`, `--remote-debugging-port=${String(port)}`, 'about:blank'],
	{ stdio: 'ignore' },
);

async function target() {
	for (let i = 0; i < 50; i++) {
		try {
			const pages = await (await fetch(`http://127.0.0.1:${String(port)}/json`)).json();
			const page = pages.find((p) => p.type === 'page');
			if (page) return page.webSocketDebuggerUrl;
		} catch {
			// Chrome is still starting.
		}
		await new Promise((r) => setTimeout(r, 200));
	}
	throw new Error('Chrome did not start');
}

const socket = new WebSocket(await target());
await new Promise((resolve, reject) => {
	socket.addEventListener('open', resolve);
	socket.addEventListener('error', reject);
});
let nextId = 0;
const waiting = new Map();
socket.addEventListener('message', (event) => {
	const message = JSON.parse(event.data);
	if (message.id && waiting.has(message.id)) {
		waiting.get(message.id)(message);
		waiting.delete(message.id);
	}
});
function send(method, params = {}) {
	return new Promise((resolve, reject) => {
		const id = ++nextId;
		waiting.set(id, (message) => (message.error ? reject(new Error(`${method}: ${message.error.message}`)) : resolve(message.result)));
		socket.send(JSON.stringify({ id, method, params }));
	});
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await mkdir(out, { recursive: true });
await send('Page.enable');
await send('Emulation.setEmulatedMedia', {
	features: [{ name: 'prefers-reduced-motion', value: motion ? 'no-preference' : 'reduce' }],
});

for (const device of DEVICES) {
	await send('Emulation.setDeviceMetricsOverride', {
		width: device.width,
		height: device.height,
		deviceScaleFactor: device.scale,
		mobile: device.mobile,
	});
	await send('Emulation.setTouchEmulationEnabled', { enabled: device.mobile });
	for (const sky of SKIES) {
		await send('Page.navigate', { url: `${base}/${sky.query}` });
		// The canvas fades in over 900 ms once the scene is up; with motion on, the ball also drops in.
		await sleep(motion ? 5200 : 2600);
		const shot = await send('Page.captureScreenshot', png ? { format: 'png' } : { format: 'jpeg', quality: 88 });
		const file = join(out, `${device.name}-${sky.name}.${png ? 'png' : 'jpg'}`);
		await writeFile(file, Buffer.from(shot.data, 'base64'));
		console.log(file);
	}
}

socket.close();
browser.kill();
await sleep(300);
await rm(profile, { recursive: true, force: true });
