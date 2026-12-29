# Text Shimmer

![preview](preview.webp)

A static headline receives one clean specular gradient sweep through its glyphs, then returns to its ordinary text color.

- **Id:** `hf-text-shimmer` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 3 s
- **From:** HyperFrames registry (HyperFrames registry: text-shimmer)

## When to use it

Use it for one short line said big.

- emphasize

## How to fill it

`text-shimmer.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="text-shimmer.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | Effortless | Text receiving the single shimmer pass. |
| `accent` | enum: green, blue, violet | green | Hue of the specular shimmer band. |
| `sweep_at` | number | 1.2 | Requested start time for the shimmer sweep. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.24, 0.75, 1.26, 1.8, 2.34, 2.82 s
- `preview.webp`: looping preview
