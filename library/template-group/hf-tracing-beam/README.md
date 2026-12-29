# Tracing Beam

![preview](preview.webp)

A glowing dash follows one SVG path through three UI elements, lifting and brightening each element in sequence.

- **Id:** `hf-tracing-beam` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: tracing-beam)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`tracing-beam.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="tracing-beam.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `labels` | string | Search,Preview,Export | Three comma-separated labels shown in path order. |
| `accent` | enum: cyan, violet, amber | cyan | Beam and active-element color. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
