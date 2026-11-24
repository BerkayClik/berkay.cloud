---
version: 1
slug: "src-pages-index-astro"
primary_target: "src/pages/index.astro"
related_targets: ["src/scripts/scene.ts","src/sky/looks.ts","src/sky/conditions.ts"]
---

# Surface: landing page (`/`)

Mode: Experience. Visitors are anyone; success is that they play with the ball, then find Blog or Contact without looking for them.

## Direction contract

THESIS: A window seat above the weather. The page is one real place, a sea of clouds at cruising altitude in late-afternoon light, with one physical object in it. It refuses the personal-site default (centred name, tagline, row of link cards) and the cartoon rendition of "cloud".

OWN-WORLD: Sky graded from deep cobalt overhead to a warm haze at the horizon; the cloud deck is backlit, glowing toward the sun and blue-violet in shade; the sun sits low on the horizon, right of centre, in frame. One ball, enamel-glossy, printed with the BERKAY artwork. Lettering is Archivo set wide and heavy, like fuselage lettering: white on the sky, with a sun-yellow rule under links.

STORY: The visitor sees a ball on clouds, moves the pointer and it rolls after them; they click and it jumps. Then they read the name and take Blog or Contact.

FIRST VIEWPORT: Full-bleed scene, horizon in the upper third so the deck owns most of the frame. Ball rests on the cloud deck, lower centre, roughly a fifth of the viewport height. "Berkay Çelik" top left in the sky at display size; Blog and Contact top right as text links; one small line of instructions bottom left; the weather report bottom right (on a phone, stacked above the instructions).

FORM: The ball idea is pinned by the brief; the world around it was chosen without the dice. seed: none (pinned) "bunun top halinde bulutların üstünde olduğu böyle mouse ile sağa sola zıplatabildiğin ... mouseu takip eden bir site", "threejs".

Signature interaction: the ball rolls toward the pointer across the cloud deck with true rolling rotation, and the clouds dent and shade under it. Motion grammar: weight, not bounce; no squash and stretch; nothing moves the ball but the visitor.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Extension: the weather below (branch `feature/weather-sky`, 2026-11-24)

Asked for by Berkay: the sky follows the weather in the visitor's city (city from the IP address only, no permission prompt), the page also says what that weather is, and "hep bulutların üstünde olalım": the camera never goes below the deck. Not yet approved for production; he reviews the design first.

The seat, the camera, the sun's position, the ball and the lettering never change. Weather changes three things only: what the deck is made of, what hangs above the seat, and how the light gets through. No weather icons, no falling rain or snow, no lightning bolts.

- Clear: the deck breaks into islands with open blue air between them; sharp sun, long view.
- Partly cloudy: the original sky, unchanged. Also the fallback when the city or the weather is unknown.
- Overcast: between two layers. A flat stratus sheet below, a grey ceiling above, a pale slit of daylight where they meet.
- Fog: a clear sky over a sea of milk. Flat, smooth deck; tall bright haze; the sun blooms.
- Rain, in two steps (light, full): low dark ceiling, rain shafts hanging in the horizon slit; the deck is pale stratus in light rain and dark, heaped nimbus in full rain.
- Snow: a thin ice veil, a 22-degree halo and a sundog around a white sun, a blue-white deck, ice crystals glinting in the air.
- Thunderstorm: anvil overhead, storm cells on the horizon, an amber slit under them, lightning as a soft glow inside the far deck.

The report is one sentence in a cabin-announcement voice, bottom right: "Below us: Istanbul. Light rain, 10 °C." Under it, in small type, how the city was guessed and the credit to Open-Meteo.

Decided without Berkay, his to overrule: no night sky in this version (the place keeps its late-afternoon light; the Worker already reports day or night, so it can be added); temperature in °F only for countries that use it; site chrome stays English.
