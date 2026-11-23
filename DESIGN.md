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
rounded:
  sm: "0.3rem"
  md: "0.6rem"
components:
  link-ruled:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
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
- **Focus follows the ground.** Focus rings are ink-blue on light pages and sun-yellow on dark ones and on the landing page.

## Typography

One family carries the voice: Archivo, set wide. Width does the work that a second display face would otherwise do: 125% for the name and page titles, 110 to 118% for headings and the wordmark, normal width for small labels. Body text is the system sans, sized 1.125rem at 1.75 line height, on a 42rem measure.

### Hierarchy
- **Display** (800, clamp 2.6rem to 6rem, 0.92): the name on the landing page; "Blog" on the index.
- **Headline** (780, clamp 2.2rem to 3.6rem, 1.02): a post title.
- **Title** (740, 1.6rem, 1.2): section headings inside a post; post titles in the list.
- **Body** (system sans, 1.125rem, 1.75): prose.
- **Label** (500, 0.9 to 0.95rem, tabular numerals): dates, footer, the instruction line.

A heading never has a kicker above it. The date sits under the title.

## Layout

- Landing page: full-bleed scene, no scroll. Name top left, links top right, one instruction line bottom left; on narrow screens the links move under the name.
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

## Motion

- The scene is the one authored moment: the ball drops in once, then follows the pointer, jumps on a click or tap and is knocked away by a fast sweep.
- Interface transitions are short ease-outs (320 to 420ms, cubic-bezier(0.16, 1, 0.3, 1)) on underlines and arrows only.
- With "reduce motion" on: no drop-in, no cloud drift, no camera lean, no landing ring. The ball still answers the pointer.
