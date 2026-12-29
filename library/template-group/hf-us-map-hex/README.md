# US Hex Grid Map

![preview](preview.webp)

Animated hexagonal tile grid map — each state as an equal-weight hex with data fill and abbreviation label

- **Id:** `hf-us-map-hex` · **Category:** map · **Shape:** 16:9 (1920x1080) · **Length:** 10 s
- **From:** HyperFrames registry (HyperFrames registry: us-map-hex)

## When to use it

Use it for a place, a route or numbers by region.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.8, 2.5, 4.2, 6, 7.8, 9.4 s
- `preview.webp`: looping preview, played at 2x
