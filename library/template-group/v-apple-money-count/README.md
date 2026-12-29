# Apple Money Count (vertical)

![preview](preview.webp)

Apple-style finance counter that counts from $0 to $10,000, flashes green, and bursts money icons with sound.

- **Id:** `v-apple-money-count` · **Category:** motion-element · **Shape:** 9:16 (1080x1920) · **Length:** 5 s
- **From:** HyperFrames, made vertical (made from hf-apple-money-count)

## When to use it

Use it for a small move inside a bigger scene.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

Already laid out for 1080x1920. Match its background and accent to the scenes around it, and keep key text out of the top 220 px and bottom 420 px.

Laid out again for a vertical frame.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
