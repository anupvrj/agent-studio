# Logo Intro Sequence (vertical)

![preview](preview.webp)

Logo stamp pops on a lined board, a kicker line gives way to the title with an accent arrow chip; seeded line distortion

- **Id:** `v-yt-logo-intro` · **Category:** logo-outro · **Shape:** 9:16 (1080x1920) · **Length:** 6 s
- **From:** HyperFrames, made vertical (made from hf-yt-logo-intro)

## When to use it

Use it for the brand at the end or a tool being introduced.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

Already laid out for 1080x1920. Match its background and accent to the scenes around it, and keep key text out of the top 220 px and bottom 420 px.

The landscape scene is enlarged and centred. Reframe it with the scale and offsets in design.html; its content is in scene.html.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
