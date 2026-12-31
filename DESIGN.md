---
name: berkay.cloud
colors:
  zenith: "#0a2a78"
  cobalt: "#1b55c9"
  haze: "#f1c9a2"
  sun: "#ffc247"
  ink: "#0b1b3a"
  page: "#f2f5fb"
  surface: "#e6ecf7"
  muted: "#47597d"
  line: "#d3dceb"
  link: "#1247b8"
  page-night: "#07132e"
  surface-night: "#0d1f47"
  text-night: "#e9eefb"
  muted-night: "#a1b2d6"
  line-night: "#1b3162"
  link-night: "#93b7ff"
typography:
  display:
    fontFamily: "Archivo Variable"
    fontWeight: 800
    fontStretch: "125%"
    letterSpacing: "-0.03em"
    lineHeight: 0.92
  headline:
    fontFamily: "Archivo Variable"
    fontWeight: 780
    fontStretch: "116%"
    letterSpacing: "-0.03em"
    lineHeight: 1.02
  title:
    fontFamily: "Archivo Variable"
    fontWeight: 740
    fontStretch: "110%"
    letterSpacing: "-0.02em"
    lineHeight: 1.2
  body:
    fontFamily: "system-ui"
    fontSize: "1.125rem"
    lineHeight: 1.75
  label:
    fontFamily: "Archivo Variable"
    fontWeight: 500
    fontSize: "0.95rem"
  report:
    fontFamily: "Archivo Variable"
    fontWeight: 700
    fontStretch: "110%"
    fontSize: "1.3rem"
    letterSpacing: "-0.01em"
    lineHeight: 1.25
  fine:
    fontFamily: "Archivo Variable"
    fontWeight: 500
    fontSize: "0.8rem"
rounded:
  sm: "0.3rem"
  md: "0.6rem"
components:
  link-ruled:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
  weather-report:
    textColor: "{colors.ink}"
    typography: "{typography.report}"
  code-block:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.md}"
---

# Design System: berkay.cloud

## Overview

**Creative north star: a window seat above the weather.** The landing page is one real place: a sea of clouds at cruising altitude, backlit by a low sun, with a single glossy ball on it. The blog is the same air with the lights up: a pale sky page, deep ink, and the sun as the only accent.

Confirmed anti-reference: childish or toy-like. No cartoon clouds, no squash and stretch, no chunky buttons, and nothing moves the ball but the visitor.

## Colors

### Primary
- **Altitude Cobalt** (#1b55c9, deepening to #0a2a78): the sky. On the landing page it is rendered by the scene, not painted in CSS; in the blog it appears as the link colour (#1247b8).

### Secondary
- **Low Sun** (#ffc247): the one accent. It is always a line, never a fill: the rule under links, the growing underline on a hovered post title, text selection, and focus rings on dark grounds.

### Neutral
- **Night Ink** (#0b1b3a): body text and headings on light pages.
- **High Haze** (#f2f5fb): the blog page, a cool pale sky, deliberately not cream.
- **Cloud Shade** (#e6ecf7): code blocks, table headers, quotes.
- **Horizon Line** (#d3dceb): hairlines between list rows and around code.

Dark scheme: #07132e page, #0d1f47 surface, #e9eefb text, #93b7ff links. It follows the system setting.

### Named rules
- **The sun is a line.** #ffc247 never fills a button or a block.
- **Focus follows the ground.** Focus rings are ink-blue on light pages and sun-yellow on dark ones and on the landing page's sky. At the foot of the landing page the ring takes the colour of the text there.
- **Ink follows the deck.** Text lying on the cloud deck is Night Ink (#0b1b3a) on a bright deck and the dark scheme's text colour (#e9eefb) on a rain or storm deck. No scrim, no shadow, no plate behind the words: the sky is graded until the words can be read on it.

## Typography

One family carries the voice: Archivo, set wide. Width does the work that a second display face would otherwise do: 125% for the name and page titles, 110 to 118% for headings and the wordmark, normal width for small labels. Body text is the system sans, sized 1.125rem at 1.75 line height, on a 42rem measure.

### Hierarchy
- **Display** (800, clamp 2.6rem to 6rem, 0.92): the name on the landing page; "Blog" on the index.
- **Headline** (780, clamp 2.2rem to 3.6rem, 1.02): a post title.
- **Title** (740, 1.6rem, 1.2): section headings inside a post; post titles in the list.
- **Body** (system sans, 1.125rem, 1.75): prose.
- **Report** (700, width 110%, clamp 1rem to 1.3rem, 1.25): the weather sentence on the landing page. The page's third voice, after the name and the links.
- **Label** (500, 0.9 to 0.95rem, tabular numerals): dates, footer, the instruction line.
- **Fine print** (500, 0.8rem): the line under the weather report that says how the city was guessed and credits the data.

A heading never has a kicker above it. The date sits under the title.

## Layout

- Landing page: full-bleed scene, no scroll. Name top left, links top right, one instruction line bottom left, the weather report bottom right. On narrow screens the links move under the name and the report stacks above the instruction line, both left-aligned.
- Blog: a single 42rem column, 4.5rem above the title, 6rem above the footer. Lists are rows divided by hairlines, not cards.

## Elevation & Depth

Flat. Depth on the landing page is real: it comes from the scene's light, haze and the ball's shadow. The blog uses no shadows; separation is tonal (Cloud Shade) or a hairline.

## Shapes

Radii are small: 0.3rem on inline code, 0.6rem on code blocks, quotes and images. Nothing is pill-shaped.

## Components

- **Ruled link:** text with a 2px sun-yellow rule that thickens on hover. Used for all navigation. External links carry a small drawn arrow, never a glyph.
- **Post row:** title, description, date; on hover a sun-yellow underline draws under the title.
- **Code block:** Cloud Shade ground, hairline border, GitHub light or dark syntax colours by scheme.
- **The ball:** enamel-gloss sphere printed with the BERKAY artwork. It rolls exactly as far as it travels, turns its print to the camera at rest, dents the cloud it sits on and throws a long shadow.
- **Weather report:** one sentence in a cabin-announcement voice, "Below us: Istanbul. Light rain, 10 °C.", with a line of fine print under it: how the city was guessed, and a ruled link to Open-Meteo. When the city or the weather is unknown the sentence says so plainly and the sky stays on its default.

- **Share card:** 1200x630, one per post and one for the site (`public/og/`). The real sky in its default weather, the title in Night Ink on the deck at bottom left, `berkay.cloud` in white at top left, the ball parked on the right. After adding a post or changing a title, run `node scripts/og-cards.mjs` with the dev server on.

## Weather

The landing page's sky follows the weather in the visitor's city. The rule that makes this one place rather than eight pictures: **the seat never moves.** The camera, the horizon, the sun's position, the ball's resting place and the lettering are the same in every sky. Weather may change three things only: what the deck is made of, what hangs above the seat, and how the light gets through. There are no weather icons, no falling rain or snow, no lightning bolts, and the camera never goes below the deck.

| Weather | The deck | Above the seat | The light |
|---|---|---|---|
| Partly cloudy (the default) | Heaped cumulus, towers far off | Open cobalt sky | Low amber sun, long shadows |
| Clear | Breaks into islands; blue air and small clouds far below show between them | Open sky | Sharp sun, long view |
| Overcast | A stratus sheet lying in long rolls | A grey ceiling with its own rolls | Flat; a pale slit of daylight at the horizon |
| Fog | Flat, smooth, milky | Open sky | Tall bright haze, the sun blooms in it |
| Light rain | Pale stratus in rolls | Low dark ceiling | Rain shafts hang in the horizon slit |
| Rain | Dark, heaped nimbus | Low dark ceiling | More and darker shafts; almost no sun |
| Snow | Soft blue-white rolls | Thin ice veil | White sun with a 22-degree halo and a sundog; ice crystals glint in the air |
| Thunderstorm | Dark, heaped, indigo | The anvil; storm cells stand between deck and ceiling | An amber slit under the cells rakes the tops; lightning glows inside a cell or the far deck |

- Rain is two looks, not a blend, so the deck is always clearly light or clearly dark and "Ink follows the deck" holds.
- Greys are tinted toward cobalt. No sky is neutral grey.
- The sky behind the name and the links stays dark enough for white lettering in every weather (at least 3:1; the lettering is large and bold).
- No night sky yet: the place keeps its late-afternoon light at every hour.
- The parameters live in `src/sky/looks.ts`, one look per weather; `?sky=<name>` previews one.

## Motion

- The scene is the one authored moment: the ball drops in once, then follows the pointer, jumps on a click or tap and is knocked away by a fast sweep.
- Interface transitions are short ease-outs (320 to 420ms, cubic-bezier(0.16, 1, 0.3, 1)) on underlines and arrows only.
- When the weather arrives after the page has opened, the sky turns to it once, over about two and a half seconds. The ball does not move with it.
- Wind in the city sets how fast the deck drifts.
- Lightning is a soft glow inside a storm cell or the far deck: it rises in 70ms, fades in about a third of a second, has at most one weaker echo, and strikes are 4 to 11 seconds apart. Never more than two pulses in a second, never a bolt, never the whole screen.
- Ice crystals drift down slowly and each catches the sun for a moment.
- With "reduce motion" on: no drop-in, no cloud drift, no camera lean, no landing ring, no turning sky (it opens already in its weather), no flashing (one storm cell stays quietly lit from inside instead) and the ice crystals hold still. The ball still answers the pointer.
