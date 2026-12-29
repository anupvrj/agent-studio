# Word-Sweep Highlight (vertical)

![preview](preview.webp)

A sentence whose word-by-word emphasis is driven by a single scalar — tween it to sync the highlight with a voiceover

- **Id:** `v-mk-callout-highlight` · **Category:** caption · **Shape:** 9:16 (1080x1920) · **Length:** 8 s
- **From:** HyperFrames, made vertical (made from hf-mk-callout-highlight)

## When to use it

Use it for spoken words on screen, for the whole reel.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

Already laid out for 1080x1920. Match its background and accent to the scenes around it, and keep key text out of the top 220 px and bottom 420 px.

The landscape scene is enlarged and centred. Reframe it with the scale and offsets in design.html; its content is in scene.html.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.64, 2, 3.36, 4.8, 6.24, 7.52 s
- `preview.webp`: looping preview, played at 2x
