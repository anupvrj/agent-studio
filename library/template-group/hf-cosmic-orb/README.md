# Cosmic Orb

![preview](preview.webp)

An iridescent soap-bubble planet: a slowly spinning sphere of nebula bands, dust lanes and twinkling stars wrapped in a refracting glass limb with chromatic aberration at the edge.

- **Id:** `hf-cosmic-orb` · **Category:** background · **Shape:** 16:9 (1920x1080) · **Length:** 10 s
- **From:** HyperFrames registry (HyperFrames registry: cosmic-orb)

## When to use it

Use it for the layer behind your own text or footage.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `hue` | number | 268 | Nebula hue |
| `accent` | number | 196 | Accent hue |
| `spin` | number | 0.035 | Spin rate |
| `stars` | number | 1 | Star density |
| `glow` | number | 1 | Glow intensity |
| `size` | number | 0.86 | Orb size |
| `pulse` | number | 0 | Beat pulse |
| `pulseEnvelope` | string |  | Beat pulse envelope (comma-separated 0-1 samples) |
| `backdrop` | color | #04040a | Backdrop |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.8, 2.5, 4.2, 6, 7.8, 9.4 s
- `preview.webp`: looping preview, played at 2x
