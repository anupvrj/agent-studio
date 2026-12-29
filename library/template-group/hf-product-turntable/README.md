# Product Turntable

![preview](preview.webp)

A product turns a full revolution on a studio plinth in a seamless loop. Drop in a GLB or glTF model, or keep the built-in drink can with your own label.

- **Id:** `hf-product-turntable` · **Category:** 3d · **Shape:** 16:9 (1920x1080) · **Length:** 6 s
- **From:** HyperFrames registry (HyperFrames registry: product-turntable)

## When to use it

Use it for one hero object.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
