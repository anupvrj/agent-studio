# Grain Field

![preview](preview.webp)

A clearly visible accent-tinted dot field drifts over a subtle luminance gradient in an exact ambient loop.

- **Id:** `hf-grain-field` · **Category:** background · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: grain-field)

## When to use it

Use it for the layer behind your own text or footage.

- orient

## How to fill it

`grain-field.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="grain-field.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `density` | enum: fine, coarse | fine | Dot size and spacing across the grain field. |
| `accent` | enum: green, blue, violet | green | Accent token family used to color the dots and luminance wash. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
