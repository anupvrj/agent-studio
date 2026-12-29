# Mark to Wordmark (vertical)

![preview](preview.webp)

A tilted product window pushes in on its tiny sidebar logo, which hands off to a large two-part mark; the mark slides aside and the wordmark unfolds from behind it letter by letter with a tagline.

- **Id:** `v-mark-to-wordmark` · **Category:** logo-outro · **Shape:** 9:16 (1080x1920) · **Length:** 9.4 s
- **From:** HyperFrames, made vertical (made from hf-mark-to-wordmark)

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
- `frames.jpg`: six key frames, side by side at 0.75, 2.35, 3.96, 5.65, 7.35, 8.85 s
- `preview.webp`: looping preview, played at 2x
