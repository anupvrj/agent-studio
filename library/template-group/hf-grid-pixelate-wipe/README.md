# Grid Pixelate Wipe

![preview](preview.webp)

Transition effect where the screen dissolves into a grid of squares that fade out with staggered timing — use between scenes

- **Id:** `hf-grid-pixelate-wipe` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 8 s
- **From:** HyperFrames registry (HyperFrames registry: grid-pixelate-wipe)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`grid-pixelate-wipe.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.64, 2, 3.36, 4.8, 6.24, 7.52 s
- `preview.webp`: looping preview, played at 2x
