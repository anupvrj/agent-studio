# Colorama Wipe

![preview](preview.webp)

Headline reveal through a feathered, leaning wipe front that is blurred and colour-mapped as it passes, then settles to clean type and wipes off again — the After Effects masked-text + Compound Blur + Colorama 'shiny wipe' as a deterministic canvas effect on any text element

- **Id:** `hf-colorama-wipe` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 3.6 s
- **From:** HyperFrames registry (HyperFrames registry: colorama-wipe)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`colorama-wipe.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="colorama-wipe.html"` and set values in `data-variable-values`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.29, 0.92, 1.54, 2.2, 2.86, 3.45 s
- `preview.webp`: looping preview, played at 1.22x
