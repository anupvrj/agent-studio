# Lower Third — Bold Block (vertical)

![preview](preview.webp)

High-energy podcast lower third: solid dark block wipes in, uppercase name slams up, accent tag pops

- **Id:** `v-lt-bold-block` · **Category:** lower-third · **Shape:** 9:16 (1080x1920) · **Length:** 4.8 s
- **From:** HyperFrames, made vertical (made from hf-lt-bold-block)

## When to use it

Use it for naming a person, place or source over footage.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

Already laid out for 1080x1920. Match its background and accent to the scenes around it, and keep key text out of the top 220 px and bottom 420 px.

The landscape scene is enlarged and centred. Reframe it with the scale and offsets in design.html; its content is in scene.html.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.39, 1.21, 2.03, 2.9, 3.77, 4.54 s
- `preview.webp`: looping preview, played at 1.61x
