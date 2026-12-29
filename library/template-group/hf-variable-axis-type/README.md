# Variable Axis Type

![preview](preview.webp)

A locked one-line headline whose weight or width axis morphs into a decisive emphasis beat.

- **Id:** `hf-variable-axis-type` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 1.6 s
- **From:** HyperFrames registry (HyperFrames registry: variable-axis-type)

## When to use it

Use it for one short line said big.

- emphasize

## How to fill it

`variable-axis-type.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="variable-axis-type.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | IMPACT | Word or short headline to emphasize. |
| `axis` | enum: wght, wdth | wght | Variable-font axis used for the emphasis morph. |
| `fromValue` | number | 200 | Starting coordinate on the selected font axis. |
| `toValue` | number | 900 | Ending coordinate on the selected font axis. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.13, 0.42, 0.7, 1, 1.3, 1.57 s
- `preview.webp`: looping preview
