# Beat Pulse Background

![preview](preview.webp)

An accent-derived backdrop pulses its glow intensity and saturation on a deterministic, supplied beat grid.

- **Id:** `hf-beat-pulse-background` · **Category:** background · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: beat-pulse-background)

## When to use it

Use it for the layer behind your own text or footage.

- emphasize

## How to fill it

`beat-pulse-background.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="beat-pulse-background.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `beats` | string | 0.5,1.0,1.5,2.0,2.5,3.0,3.5 | Comma-separated beat times in seconds. Invalid entries are ignored and numeric values are clamped to the composition duration. |
| `accent` | enum: green, blue, violet | green | Accent token family used by the pulsing glow. |
| `intensity` | enum: subtle, club | subtle | Strength of the glow and saturation pulse. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
