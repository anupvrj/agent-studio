# Distortion Transitions

![preview](preview.webp)

Showcase of warp and distortion transitions

- **Id:** `hf-transitions-distortion` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 21 s
- **From:** HyperFrames registry (HyperFrames registry: transitions-distortion)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 1.68, 5.25, 8.82, 12.6, 16.38, 19.74 s
- `preview.webp`: looping preview, played at 2x
