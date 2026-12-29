# Hairline Arc Gauge

![preview](preview.webp)

Thin circular gauge that draws on while its percentage counts up; one helper call drives both

- **Id:** `hf-mk-usage-arc` · **Category:** chart · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: mk-usage-arc)

## When to use it

Use it for a comparison or change in numbers.

## How to fill it

`mk-usage-arc.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="mk-usage-arc.html"` and set values in `data-variable-values`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
