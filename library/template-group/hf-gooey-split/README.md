# Gooey Split

![preview](preview.webp)

A dot splits into a three-dot menu with a gooey metaball neck, spins into a swirl mark under directional shutter motion blur, then breaks back into three dots and merges into one. The goo is an SVG blur-and-threshold filter on the dots; the blur integrates each part along its real trajectory, so the smear follows the direction and speed of the spin.

- **Id:** `hf-gooey-split` · **Category:** logo-outro · **Shape:** 16:9 (1920x1080) · **Length:** 4.7 s
- **From:** HyperFrames registry (HyperFrames registry: gooey-split)

## When to use it

Use it for the brand at the end or a tool being introduced.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.38, 1.19, 1.99, 2.85, 3.71, 4.46 s
- `preview.webp`: looping preview, played at 1.58x
