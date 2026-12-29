# World Map

![preview](preview.webp)

Animated world choropleth with country-by-country reveal, tooltip labels, and rotating globe inset — D3 Natural Earth projection

- **Id:** `hf-world-map` · **Category:** map · **Shape:** 16:9 (1920x1080) · **Length:** 14 s
- **From:** HyperFrames registry (HyperFrames registry: world-map)

## When to use it

Use it for a place, a route or numbers by region.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 1.12, 3.5, 5.88, 8.4, 10.92, 13.16 s
- `preview.webp`: looping preview, played at 2x
