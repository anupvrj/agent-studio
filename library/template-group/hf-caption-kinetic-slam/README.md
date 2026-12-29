# Kinetic Slam captions (HyperFrames)

![preview](preview.webp)

Full-screen single-word display with alternating entrance directions Re-sized from 1920x1080 to the 9:16 frame and lifted above the bottom safe zone; it groups the words itself.

- **Id:** `hf-caption-kinetic-slam` · **Category:** caption · **Shape:** 9:16 (1080x1920) · **Length:** 4 s
- **From:** HyperFrames, already fitted to our reels (library/templates/hf-caption-kinetic-slam)

## When to use it

Use it for spoken words on screen, for the whole reel.

- kinetic
- typography
- slam

## How to fill it

In a pipeline, use `"template": "hf-caption-kinetic-slam"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `bottom` | number | 470 | px from the bottom of the frame to the caption line (>= 420) |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
