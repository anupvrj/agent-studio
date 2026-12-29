# Outline Draw

![preview](preview.webp)

A rounded outline that proves a callout by drawing clockwise as a hollow conic-gradient border with a clean closure.

- **Id:** `hf-outline-draw` · **Category:** effect · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: outline-draw)

## When to use it

Use it for a texture or look on top of another scene.

- prove

## How to fill it

`outline-draw.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="outline-draw.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `progress` | number | 100 | Final percentage of the outline that is drawn. |
| `thickness` | number | 6 | Outline stroke in tenths of the host width. |
| `radius` | number | 24 | Corner radius in tenths of the host smaller dimension. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
