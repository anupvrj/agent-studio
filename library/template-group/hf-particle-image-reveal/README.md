# Particle Image Reveal

![preview](preview.webp)

A seeded deterministic particle field converges and settles while a slotted image reveals beneath it, the trail thinning until the image holds clean.

- **Id:** `hf-particle-image-reveal` · **Category:** reveal · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: particle-image-reveal)

## When to use it

Use it for bringing one element in.

- reveal

## How to fill it

`particle-image-reveal.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="particle-image-reveal.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `density` | enum: low, med, high | med | Particle count for the converging field. |
| `direction` | enum: ltr, center | ltr | ltr sweeps the reveal left to right; center opens an iris from the middle outward. |
| `accent` | enum: green, blue, violet | green | Particle and monogram color: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the revealed image holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
