# Lottie Character Walk

![preview](preview.webp)

A jointed flat character walks in on planted feet, stops and points at a card; the body acting is a Lottie file and the stage is GSAP.

- **Id:** `hf-lottie-character-walk` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 7.5 s
- **From:** HyperFrames registry (HyperFrames registry: lottie-character-walk)

## When to use it

Use it for a small move inside a bigger scene.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | string | Meet your guide | Card title |
| `body` | string | Walks in on planted feet, then points the way. | Card text |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.6, 1.88, 3.15, 4.5, 5.85, 7.05 s
- `preview.webp`: looping preview, played at 2x
