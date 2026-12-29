# White pill + accent underline

![preview](preview.webp)

A white rounded pill low on the frame (y 1352-1484). Words go from soft grey to ink as they are spoken; the key word turns accent and gets a thick accent underline. Reads on any background, including photos and b-roll.

- **Id:** `caption-pill-underline` · **Category:** caption · **Shape:** 9:16 (1080x1920) · **Length:** 1 s
- **From:** Our library (library/templates/caption-pill-underline)

## When to use it

Use it for spoken words on screen, for the whole reel.

- warm / paper styles and photo-heavy reels
- b-roll and people footage

## How to fill it

In a pipeline, use `"template": "caption-pill-underline"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `top` | number | 1352 | pill top; keep the bottom (top + 132) above 1500 |

## Style

Designed in the `warm-paper` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.08, 0.25, 0.42, 0.6, 0.78, 0.9 s
- `preview.webp`: looping preview
