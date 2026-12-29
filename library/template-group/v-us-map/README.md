# US Map (vertical)

![preview](preview.webp)

Animated US choropleth map with staggered state reveals, value labels, and gradient legend — pure inline SVG with GSAP

- **Id:** `v-us-map` · **Category:** map · **Shape:** 9:16 (1080x1920) · **Length:** 12 s
- **From:** HyperFrames, made vertical (made from hf-us-map)

## When to use it

Use it for a place, a route or numbers by region.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

Already laid out for 1080x1920. Match its background and accent to the scenes around it, and keep key text out of the top 220 px and bottom 420 px.

The landscape scene is enlarged and centred. Reframe it with the scale and offsets in design.html; its content is in scene.html.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.96, 3, 5.04, 7.2, 9.36, 11.28 s
- `preview.webp`: looping preview, played at 2x
