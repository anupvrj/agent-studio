# Tilt Card

![preview](preview.webp)

A transitions.dev-inspired tilt card primitive with depth layers and hover-style parallax

- **Id:** `hf-tilt-card` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: tilt-card)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`tilt-card.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `eyebrow` | string | Primitive | Small uppercase kicker above the headline. |
| `headline` | string | Agent-ready motion | Large card headline. |
| `glow` | enum: tight, standard, wide | standard | How far the corner glow reaches past the card edges, which sets both its spread at rest and how far the timeline drift carries it. |
| `accent` | enum: indigo, emerald, violet | indigo | Colour family of the card gradient, corner glow, eyebrow and drop shadow. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
