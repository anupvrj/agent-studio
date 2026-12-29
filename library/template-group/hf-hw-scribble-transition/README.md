# Scribble Transition

![preview](preview.webp)

Overlay transition: scribble bands accumulate to cover the frame with a solid backstop, the host cuts beneath, and the scribble clears

- **Id:** `hf-hw-scribble-transition` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 2.2 s
- **From:** HyperFrames registry (HyperFrames registry: hw-scribble-transition)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.18, 0.56, 0.94, 1.35, 1.76, 2.11 s
- `preview.webp`: looping preview
