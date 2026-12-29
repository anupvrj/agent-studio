# Orbit Card (vertical)

![preview](preview.webp)

A single feature card orbits a dot sphere on approved Blender camera motion.

- **Id:** `v-orbit-card` · **Category:** 3d · **Shape:** 9:16 (1080x1920) · **Length:** 10 s
- **From:** HyperFrames, made vertical (made from hf-orbit-card)

## When to use it

Use it for one hero object.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

Already laid out for 1080x1920. Match its background and accent to the scenes around it, and keep key text out of the top 220 px and bottom 420 px.

The landscape scene is enlarged and centred. Reframe it with the scale and offsets in design.html; its content is in scene.html.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.8, 2.5, 4.2, 6, 7.8, 9.4 s
- `preview.webp`: looping preview, played at 2x
