# Handwritten Write-On Title (vertical)

![preview](preview.webp)

True glyph write-on: filled Caveat letterforms revealed by baked per-glyph centerline strokes traced in real stroke order with a curvature-adaptive pen-velocity ease (fast on straights, slow into curves, inter-stroke pen lifts); optional squiggle underline; boils

- **Id:** `v-hw-write-title` · **Category:** kinetic-text · **Shape:** 9:16 (1080x1920) · **Length:** 6 s
- **From:** HyperFrames, made vertical (made from hf-hw-write-title)

## When to use it

Use it for one short line said big.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

Already laid out for 1080x1920. Match its background and accent to the scenes around it, and keep key text out of the top 220 px and bottom 420 px.

The landscape scene is enlarged and centred. Reframe it with the scale and offsets in design.html; its content is in scene.html.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
