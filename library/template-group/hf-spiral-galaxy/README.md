# Spiral Galaxy

![preview](preview.webp)

A spiral galaxy seen from outside, turning with real differential rotation: inner stars orbit faster than outer ones, so the arms wind up over the shot instead of spinning rigidly. 20,000 additive GPU sprites, seeded once and solved directly from time, so any frame can be rendered on its own.

- **Id:** `hf-spiral-galaxy` · **Category:** background · **Shape:** 16:9 (1920x1080) · **Length:** 10 s
- **From:** HyperFrames registry (HyperFrames registry: spiral-galaxy)

## When to use it

Use it for the layer behind your own text or footage.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `stars` | number | 20000 | Star count |
| `arms` | number | 3 | Arm count |
| `rate` | number | 0.25 | Rotation rate |
| `glow` | number | 1.9 | Core brightness |
| `size` | number | 10 | Star size |
| `core` | color | #ffa575 | Core colour |
| `rim` | color | #311599 | Rim colour |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.8, 2.5, 4.2, 6, 7.8, 9.4 s
- `preview.webp`: looping preview, played at 2x
