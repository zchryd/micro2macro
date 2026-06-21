# micro ⟶ macro

An infinite, seamlessly looping zoom across ~37 orders of magnitude — from the
electron shells of an atom out to the cosmic web of the observable universe,
which resolves into the shape of the opening atom and loops.

No images, no libraries, no build step. Everything is drawn procedurally on a
single `<canvas>`.

## Run it

Open `index.html` in any modern browser. That's it.

## The journey

The camera advances forever along a logarithmic zoom axis. Fifteen scenes sit
two decades apart; each fades in huge around you, settles to full frame, then
shrinks into the centre of the next. Three visual languages take turns:

**Micro (abstract / scientific render)**
`THE ATOM → MOLECULE → DNA → THE CELL`

**The lived hour (photographic / cinematic)** — a single human evening shot on
film: golden-hour skin, the frozen peak of a skateboard trick, a backyard at
night, blue-hour streets, a city like a nervous system of light, and dawn at the
coast. This band gets its own grammar: letterbox bars, a contrast/saturation
grade, hard cuts with flash frames and handheld camera kicks, lens flares and
bokeh.
`THE FACE → THE AIR → THE BACKYARD → THE STREETS → THE CITY → THE COAST`

**Macro (abstract / scientific render)**
`EARTH → SOLAR SYSTEM → THE GALAXY → THE COSMIC WEB`

The loop closes because the final scene — the cosmic web — is built from the
*exact same geometry* as the first: the same nucleus cluster, the same orbital
ellipses, the same bodies moving at the same angles (electrons become galaxies).
The universe at its largest *is* the opening frame.

## Controls

| input | action |
|-------|--------|
| autoplay | runs on load (~2¼ min per loop) |
| scroll / drag | scrub the zoom in either direction |
| space | play / pause |
| rail (right edge) | jump to any scale |
| speed button | cycle 0.5× – 4× |

## Files

- `index.html` — markup, HUD, overlays, letterbox
- `main.js` — the whole engine: scene definitions, the zoom loop, film grammar

Built with Claude Code.
