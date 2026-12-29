# Cuboid Carousel

![preview](preview.webp)

A chain of bevelled cuboids rides a travelling wave as a content carousel.

- **Id:** `hf-cuboid-carousel` · **Category:** carousel · **Shape:** 16:9 (1920x1080) · **Length:** 6.67 s
- **From:** HyperFrames registry (HyperFrames registry: cuboid-carousel)

## When to use it

Use it for several images or products in one scene.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.53, 1.67, 2.8, 4, 5.2, 6.27 s
- `preview.webp`: looping preview, played at 2x
