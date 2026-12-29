# Plain room

![preview](preview.webp)

A plain light or dark room with one centred line. For previews, holds and short gaps.

- **Id:** `bg-plain` · **Category:** utility · **Shape:** 9:16 (1080x1920) · **Length:** 2 s
- **From:** Our library (library/templates/bg-plain)

## When to use it

Use it for a plain base for other elements.

- a breath between sections
- testing

## How to fill it

In a pipeline, use `"template": "bg-plain"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | text |  | max 18 characters |
| `tone` | text | light |  |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.16, 0.5, 0.84, 1.2, 1.56, 1.88 s
- `preview.webp`: looping preview
