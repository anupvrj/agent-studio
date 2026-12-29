# Ordered Dither Pass

![preview](preview.webp)

Bayer-matrix ordered dithering quantizes a slotted scene (rasterized once at mount): the image emerges from pure 2-tone noise to clean, or dissolves the reverse. Stateless per frame, never error diffusion.

- **Id:** `hf-ordered-dither-pass` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: ordered-dither-pass)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- reveal
- bridge

## How to fill it

`ordered-dither-pass.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="ordered-dither-pass.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `matrix` | enum: 2, 4, 8 | 4 | Bayer matrix size: 2 is the coarsest crosshatch, 8 the smoothest ordered grain. |
| `direction` | enum: in, out | in | in resolves noise to clean; out dissolves clean to noise and holds it. |
| `levels` | number | 2 | Quantization levels per color channel during the dithered phase. |
| `accent` | enum: green, blue, violet | green | Light tone of the 2-tone noise phase: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the final state holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
