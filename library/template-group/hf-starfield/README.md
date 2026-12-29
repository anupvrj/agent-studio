# Starfield

![preview](preview.webp)

Seek-safe night-sky overlay: sparse or dense stars in three size tiers that twinkle and drift in two parallax layers, radial-masked to keep the frame center clear

- **Id:** `hf-starfield` · **Category:** background · **Shape:** 16:9 (1920x1080) · **Length:** 6 s
- **From:** HyperFrames registry (HyperFrames registry: starfield)

## When to use it

Use it for the layer behind your own text or footage.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `density` | enum: sparse, dense | sparse | Star count across the frame. |
| `tone` | enum: warm, cool, white | warm | Star color mix. |
| `speed` | enum: slow, fast | slow | How fast stars pulse. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
