# Minimal Gradient Background

![preview](preview.webp)

Procedural soft-blob gradient backdrop in a minimalist presentation style: two radial blobs drifting over a base color, with an animatable rounded-card bar mask and optional frosted-glass mode

- **Id:** `hf-mk-background` · **Category:** background · **Shape:** 16:9 (1920x1080) · **Length:** 10 s
- **From:** HyperFrames registry (HyperFrames registry: mk-background)

## When to use it

Use it for the layer behind your own text or footage.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.8, 2.5, 4.2, 6, 7.8, 9.4 s
- `preview.webp`: looping preview, played at 2x
