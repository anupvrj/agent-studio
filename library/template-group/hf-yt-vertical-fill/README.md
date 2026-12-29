# Vertical Media Filler

![preview](preview.webp)

Portrait media filling a widescreen frame via blurred-scale, mirror, or copy side fills; grid texture and foreground contrast lift (images inside the block; keep live footage in the host)

- **Id:** `hf-yt-vertical-fill` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 8 s
- **From:** HyperFrames registry (HyperFrames registry: yt-vertical-fill)

## When to use it

Use it for a small move inside a bigger scene.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.64, 2, 3.36, 4.8, 6.24, 7.52 s
- `preview.webp`: looping preview, played at 2x
