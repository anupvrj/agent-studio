# Halftone Dissolve

![preview](preview.webp)

Scene A dissolves into scene B through a growing halftone dot field: accent ink dots pop onto a fixed grid smallest-first, each opens into a window onto B, until the windows merge and B fully replaces A.

- **Id:** `hf-halftone-dissolve` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: halftone-dissolve)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- bridge

## How to fill it

`halftone-dissolve.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="halftone-dissolve.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `dot_size` | enum: small, medium, large | medium | Grid pitch for the halftone field. |
| `direction` | enum: ltr, center, noise | ltr | Threshold ordering: ltr sweeps left to right, center grows from the middle, noise scatters. |
| `dissolve_at` | number | 1.1 | Seconds from mount start when the dissolve begins. |
| `accent` | enum: green, blue, violet | green | Ink dot color: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: scene B holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
