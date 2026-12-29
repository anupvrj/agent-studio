# 3D UI Reveal

![preview](preview.webp)

Perspective 3D reveal animation for UI elements

- **Id:** `hf-ui-3d-reveal` · **Category:** 3d · **Shape:** 16:9 (1920x1080) · **Length:** 13 s
- **From:** HyperFrames registry (HyperFrames registry: ui-3d-reveal)

## When to use it

Use it for one hero object.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 1.04, 3.25, 5.46, 7.8, 10.14, 12.22 s
- `preview.webp`: looping preview, played at 2x
