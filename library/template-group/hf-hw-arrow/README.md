# Hand-Drawn Arrow

![preview](preview.webp)

Wobbled draw-on arrow with straight, gentle, and swoop curve poses, a four-way stroke texture matrix (plain/soft/sharp/spray), and a travel-aligned head-arrival stretch pulse with spring recovery; boils while on screen

- **Id:** `hf-hw-arrow` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: hw-arrow)

## When to use it

Use it for one short line said big.

## How to fill it

`hw-arrow.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="hw-arrow.html"` and set values in `data-variable-values`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
