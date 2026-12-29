# Morph Text

![preview](preview.webp)

Gooey text morph — cycles through an editable word list using SVG threshold + GSAP-driven blur for a fluid, satisfying transition effect

- **Id:** `hf-morph-text` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 15 s
- **From:** HyperFrames registry (HyperFrames registry: morph-text)

## When to use it

Use it for one short line said big.

## How to fill it

`morph-text.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="morph-text.html"` and set values in `data-variable-values`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 1.2, 3.75, 6.3, 9, 11.7, 14.1 s
- `preview.webp`: looping preview, played at 2x
