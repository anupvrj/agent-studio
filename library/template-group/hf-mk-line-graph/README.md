# Minimal Line Graph

![preview](preview.webp)

One or two SVG series draw on with dots popping and value labels riding the draw front; dim baseline axis, x-labels, color-dot legend

- **Id:** `hf-mk-line-graph` · **Category:** chart · **Shape:** 16:9 (1920x1080) · **Length:** 7 s
- **From:** HyperFrames registry (HyperFrames registry: mk-line-graph)

## When to use it

Use it for a comparison or change in numbers.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.56, 1.75, 2.94, 4.2, 5.46, 6.58 s
- `preview.webp`: looping preview, played at 2x
