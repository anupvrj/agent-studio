# Beat Accent

![preview](preview.webp)

A single music-hit sting: impact flash, micro scale-pulse on the subject, immediate decay.

- **Id:** `hf-beat-accent` · **Category:** effect · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: beat-accent)

## When to use it

Use it for a texture or look on top of another scene.

- emphasize

## How to fill it

`beat-accent.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="beat-accent.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | BOOM | Word or short label emphasized by the beat hit. |
| `flashColor` | enum: accent, soft, bright | accent | Token-backed accent tone used by the radial flash. |
| `intensity` | number | 1 | Strength of the scale pulse, flash, and shake. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
