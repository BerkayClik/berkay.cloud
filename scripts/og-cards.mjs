#!/usr/bin/env node
// Makes the 1200x630 share cards (og:image) in public/og: one per post, plus site.jpg for every other page.
// Each card is the real landing page sky with the post's title set in the site's lettering.
//
//   npx astro dev --background && node scripts/og-cards.mjs [base URL] [--only=en/some-post,site]
//
// Run it after adding a post or changing a title. Needs Google Chrome. No dependencies.

import { spawn } from 'node:child_process';
import { glob, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const args = process.argv.slice(2);
const base = args.find((a) => !a.startsWith('--')) ?? 'http://localhost:4321';
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const content = 'src/content/blog';

let cards = [{ id: 'site', title: 'Berkay Çelik', lang: 'tr' }];
for await (const file of glob('**/index.md', { cwd: content })) {
	const text = await readFile(join(content, file), 'utf8');
	const title = text.match(/^title:\s*(.+)$/m)?.[1]?.trim().replace(/^(["'])(.*)\1$/, '$2');
	if (!title) throw new Error(`No title in ${file}`);
	cards.push({ id: dirname(file), title, lang: text.match(/^lang:\s*(\w+)/m)?.[1] ?? 'tr' });
}
if (only) cards = cards.filter((card) => only.includes(card.id));

const profile = await mkdtemp(join(tmpdir(), 'og-cards-'));
const port = 9300 + Math.floor(Math.random() * 500);
const browser = spawn(
	chrome,
	['--headless=new', '--use-angle=metal', '--enable-gpu', '--hide-scrollbars', `--user-data-dir=${profile}`, `--remote-debugging-port=${String(port)}`, 'about:blank'],
	{ stdio: 'ignore' },
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
	for (let i = 0; i < 50; i++) {
		try {
			const pages = await (await fetch(`http://127.0.0.1:${String(port)}/json`)).json();
			const page = pages.find((p) => p.type === 'page');
			if (page) return page.webSocketDebuggerUrl;
		} catch {
			// Chrome is still starting.
		}
		await sleep(200);
	}
	throw new Error('Chrome did not start');
}

try {
	const socket = new WebSocket(await target());
	await new Promise((resolve, reject) => {
		socket.addEventListener('open', resolve);
		socket.addEventListener('error', reject);
	});
	let nextId = 0;
	const waiting = new Map();
	socket.addEventListener('message', (event) => {
		const message = JSON.parse(event.data);
		waiting.get(message.id)?.(message);
		waiting.delete(message.id);
	});
	const send = (method, params = {}) =>
		new Promise((resolve, reject) => {
			const id = ++nextId;
			waiting.set(id, (message) => (message.error ? reject(new Error(`${method}: ${message.error.message}`)) : resolve(message.result)));
			socket.send(JSON.stringify({ id, method, params }));
		});

	await send('Page.enable');
	await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
	await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });

	for (const card of cards) {
		await send('Page.navigate', { url: `${base}/?sky=cloudy` });
		await sleep(2500);
		// The ball follows the pointer: park it on the right, clear of the title.
		for (const x of [700, 850, 1000]) {
			await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: 400 });
			await sleep(300);
		}
		await sleep(1800);
		const css = `
			.top nav, .foot, astro-dev-toolbar { display: none !important; }
			.top { position: fixed !important; inset: 0 !important; width: auto !important; height: auto !important; max-width: none !important; padding: 0 !important; display: block !important; }
			.top h1 { position: absolute; left: 72px; bottom: 60px; width: 900px; margin: 0; font-size: ${card.id === 'site' ? 116 : 82}px !important; line-height: 1.04 !important; text-wrap: balance; color: #0b1b3a !important; }
			.top p { position: absolute; left: 72px; top: 56px; margin: 0; font: 700 38px 'Archivo Variable'; font-stretch: 110%; color: #fff; }`;
		await send('Runtime.evaluate', {
			expression: `{
				document.documentElement.lang = ${JSON.stringify(card.lang)};
				const style = document.createElement('style');
				style.textContent = ${JSON.stringify(css)};
				document.head.append(style);
				document.querySelector('.top h1').textContent = ${JSON.stringify(card.title.replaceAll("'", '’'))};
				const by = document.createElement('p');
				by.textContent = 'berkay.cloud';
				document.querySelector('.top').append(by);
			}`,
		});
		await sleep(500);
		const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
		const file = join('public/og', `${card.id}.jpg`);
		await mkdir(dirname(file), { recursive: true });
		await writeFile(file, Buffer.from(shot.data, 'base64'));
		console.log(file);
	}
	socket.close();
} finally {
	browser.kill();
	await sleep(300);
	await rm(profile, { recursive: true, force: true });
}
