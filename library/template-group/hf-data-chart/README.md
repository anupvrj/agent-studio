# Data Chart

![preview](preview.webp)

Animated bar + line chart with staggered reveal, NYT-style typography, and value labels

- **Id:** `hf-data-chart` · **Category:** chart · **Shape:** 16:9 (1920x1080) · **Length:** 15 s
- **From:** HyperFrames registry (HyperFrames registry: data-chart)

## When to use it

Use it for a comparison or change in numbers.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 1.2, 3.75, 6.3, 9, 11.7, 14.1 s
- `preview.webp`: looping preview, played at 2x
