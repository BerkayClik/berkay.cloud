// The one dynamic piece of the site: `/api/sky` says which city the visitor seems to be in
// and what the weather is there. Everything else is served straight from the static build.
//
// Privacy: the city comes from Cloudflare's own lookup of the connecting address (`request.cf`),
// so no third-party location service ever sees the visitor. The address itself is never read,
// logged or stored here. Open-Meteo only receives coordinates rounded to about 10 km, and the
// request comes from Cloudflare, not from the visitor's browser.

import { conditionFromCode, type SkyReport } from '../src/sky/conditions';

interface Env {
	ASSETS: Fetcher;
}

const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast';
/** How long one area's weather is reused before Open-Meteo is asked again. */
const WEATHER_TTL = 900;
/** How long a visitor's browser keeps its own answer. */
const BROWSER_TTL = 600;

function json(body: SkyReport | { error: string }, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
			// The answer depends on who is asking, so only that visitor's browser may keep it.
			'Cache-Control': status === 200 ? `private, max-age=${String(BROWSER_TTL)}` : 'no-store',
			'X-Robots-Tag': 'noindex',
		},
	});
}

function text(value: unknown): string | null {
	return typeof value === 'string' && value.length > 0 && value.length <= 80 ? value : null;
}

async function askOpenMeteo(latitude: string, longitude: string): Promise<SkyReport['weather']> {
	const url = new URL(OPEN_METEO);
	url.searchParams.set('latitude', latitude);
	url.searchParams.set('longitude', longitude);
	url.searchParams.set('current', 'temperature_2m,weather_code,is_day,wind_speed_10m');
	const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
	if (!response.ok) return null;
	const data = (await response.json()) as { current?: Record<string, unknown> };
	const current = data.current;
	if (!current) return null;
	const code = Number(current.weather_code);
	const tempC = Number(current.temperature_2m);
	const windKmh = Number(current.wind_speed_10m);
	if (!conditionFromCode(code) || !Number.isFinite(tempC)) return null;
	return { code, tempC, isDay: current.is_day === 1, windKmh: Number.isFinite(windKmh) ? windKmh : 0 };
}

async function sky(request: Request, ctx: ExecutionContext): Promise<Response> {
	const cf = request.cf;
	const city = text(cf?.city);
	const country = text(cf?.country);
	const latitude = Number.parseFloat(String(cf?.latitude));
	const longitude = Number.parseFloat(String(cf?.longitude));
	if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
		return json({ city, country, weather: null });
	}

	// One decimal is roughly 10 km: enough for the weather, and neighbours share one cached answer.
	const lat = latitude.toFixed(1);
	const lon = longitude.toFixed(1);
	const cacheKey = new Request(new URL(`/api/sky/area/${lat},${lon}`, request.url));
	const cache = caches.default;

	let weather: SkyReport['weather'] = null;
	try {
		const cached = await cache.match(cacheKey);
		if (cached) {
			weather = await cached.json();
		} else {
			weather = await askOpenMeteo(lat, lon);
			if (weather) {
				const entry = new Response(JSON.stringify(weather), {
					headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${String(WEATHER_TTL)}` },
				});
				ctx.waitUntil(cache.put(cacheKey, entry));
			}
		}
	} catch {
		// Open-Meteo slow or down: the page falls back to its default sky.
		weather = null;
	}
	return json({ city, country, weather });
}

export default {
	async fetch(request, env, ctx): Promise<Response> {
		const url = new URL(request.url);
		if (url.pathname === '/api/sky') {
			if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'GET only' }, 405);
			return sky(request, ctx);
		}
		if (url.pathname.startsWith('/api/')) return json({ error: 'Not found' }, 404);
		return env.ASSETS.fetch(request);
	},
} satisfies ExportedHandler<Env>;
