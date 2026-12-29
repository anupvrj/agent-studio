# Anamorphic Streak Flare

![preview](preview.webp)

A drifting field of bright points, each one throwing the long horizontal blue-violet streak a real anamorphic cinema lens produces. Built from the measured filter constants: a 0.3 high-pass, 80 horizontal taps at quarter resolution, a samples/3 gain and a 0x7a8aff tint.

- **Id:** `hf-vfx-anamorphic-flare` · **Category:** background · **Shape:** 16:9 (1920x1080) · **Length:** 10 s
- **From:** HyperFrames registry (HyperFrames registry: vfx-anamorphic-flare)

## When to use it

Use it for the layer behind your own text or footage.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `intensity` | number | 5 | Streak intensity |
| `threshold` | number | 0.3 | High-pass threshold |
| `streakLength` | number | 1 | Streak length gain |
| `tint` | color | #7a8aff | Streak tint |
| `bloomRadius` | number | 0 | Bloom radius |
| `timeScale` | number | 0.5 | Drift rate |
| `emitters` | number | 140 | Emitter count |
| `backdrop` | color | #04040a | Backdrop |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.8, 2.5, 4.2, 6, 7.8, 9.4 s
- `preview.webp`: looping preview, played at 2x
