# Browser card with a counting number

![preview](preview.webp)

A browser window card (tab title + header photo) scales in, skeleton rows shimmer while it 'loads', then a big accent number counts up with its label below, the header photo turns from grey to colour and the number pulses once.

- **Id:** `browser-count-card` · **Category:** stat · **Shape:** 9:16 (1080x1920) · **Length:** 3.8 s
- **From:** Our library (library/templates/browser-count-card)

## When to use it

Use it for one number the viewer must remember.

- a website, app or project result (visitors, users, signups)
- a before-to-after metric on one product
- 'what happened next' payoffs

## How to fill it

In a pipeline, use `"template": "browser-count-card"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `tab` | text | College fest website | max 24 characters |
| `image` | image | assets/fest-crowd.jpg | a landscape photo for the header strip |
| `grey_photo` | boolean | true | starts grey, turns colour when the number counts |
| `from` | number | 0 |  |
| `value` | number | 1200 |  |
| `value_text` | text | 1,200 | final text, with separators, prefix or suffix; max 7 characters |
| `number_px` | number | 250 |  |
| `label` | text | visitors | max 18 characters |
| `count_at` | number | 2 |  |
| `count_seconds` | number | 1 |  |
| `tag` | text | Sample | max 8 characters |

## Style

Designed in the `warm-paper` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.31, 0.96, 1.61, 2.3, 2.99, 3.6 s
- `preview.webp`: looping preview, played at 1.28x
