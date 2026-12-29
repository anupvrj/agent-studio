# Particle Text Dissolve

![preview](preview.webp)

Text assembles from a seeded particle cloud (or dissolves into it): per-particle targets sampled once from the rendered text bitmap at mount, table-driven particles, zero per-particle tweens, one onUpdate painter.

- **Id:** `hf-particle-text-dissolve` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: particle-text-dissolve)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- emphasize

## How to fill it

`particle-text-dissolve.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="particle-text-dissolve.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | Dissolve | The line that assembles from (or dissolves into) the particle cloud. |
| `direction` | enum: in, out | in | in assembles the text from the cloud and holds it crisp; out erases the text into the cloud and holds empty. |
| `density` | enum: low, med, high | med | Particle count cap for the field. |
| `accent` | enum: green, blue, violet | green | Text and particle color: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the end state holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
