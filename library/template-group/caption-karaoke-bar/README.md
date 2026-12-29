# Karaoke line + key bar (default)

![preview](preview.webp)

One centred line just below the middle (y 1240-1360). Words start grey and turn ink the moment they are spoken; the chunk's key word turns accent and an accent bar sweeps under it. 'boxed' puts the line on a white card for busy backgrounds. Dark scenes (caption_tone dark) switch to white text.

- **Id:** `caption-karaoke-bar` · **Category:** caption · **Shape:** 9:16 (1080x1920) · **Length:** 1.2 s
- **From:** Our library (library/templates/caption-karaoke-bar)

## When to use it

Use it for spoken words on screen, for the whole reel.

- the default for explainer reels
- clean backgrounds and UI scenes
- boxed: over photos or screenshots

## How to fill it

In a pipeline, use `"template": "caption-karaoke-bar"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `style` | text | plain |  |
| `top` | number | 1240 | line box top; keep below 1500 - 120 |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.09, 0.29, 0.49, 0.7, 0.91, 1.07 s
- `preview.webp`: looping preview
