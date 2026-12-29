# App Showcase (vertical)

![preview](preview.webp)

Fitness app product showcase with three floating smartphone screens

- **Id:** `v-app-showcase` · **Category:** product-ui · **Shape:** 9:16 (1080x1920) · **Length:** 5.5 s
- **From:** HyperFrames, made vertical (made from hf-app-showcase)

## When to use it

Use it for showing how an app or a page is used.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

Already laid out for 1080x1920. Match its background and accent to the scenes around it, and keep key text out of the top 220 px and bottom 420 px.

The landscape scene is enlarged and centred. Reframe it with the scale and offsets in design.html; its content is in scene.html.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.44, 1.38, 2.31, 3.3, 4.29, 5.17 s
- `preview.webp`: looping preview, played at 1.83x
