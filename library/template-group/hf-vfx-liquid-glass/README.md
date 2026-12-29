# Liquid Glass

![preview](preview.webp)

VFX composition block

- **Id:** `hf-vfx-liquid-glass` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 20 s
- **From:** HyperFrames registry (HyperFrames registry: vfx-liquid-glass)

## When to use it

Use it for a small move inside a bigger scene.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

In our renders the screen or glass content stays black (html-in-canvas), so check a frame before you use it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 1.6, 5, 8.4, 12, 15.6, 18.8 s
- `preview.webp`: looping preview, played at 2x
