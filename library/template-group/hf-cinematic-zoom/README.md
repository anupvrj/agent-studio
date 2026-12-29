# Cinematic Zoom

![preview](preview.webp)

Cinematic Zoom is a free transition for HyperFrames videos: the first scene blurs outward in a radial zoom with a slight colour split, and the next scene settles in from a tight zoom blur. In the 4-second preview at 1920x1080, the transition runs from second 1 to second 3.

- **Id:** `hf-cinematic-zoom` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: cinematic-zoom)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
