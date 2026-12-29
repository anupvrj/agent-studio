# Text Clone Wall Transition

![preview](preview.webp)

Overlay transition: a tiled word wall covers the frame, inverts via difference blending, and clears — hard-cut the content beneath while covered

- **Id:** `hf-mk-clone-wall-transition` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 2.4 s
- **From:** HyperFrames registry (HyperFrames registry: mk-clone-wall-transition)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.19, 0.6, 1.02, 1.45, 1.89, 2.27 s
- `preview.webp`: looping preview
