# Big percentage + proof crop

![preview](preview.webp)

A rounded paper window with a close crop of a real document drops in and a hand-drawn ring circles the proof; then a huge accent number counts up above it (19% ... 58%) with its source line, and pulses once.

- **Id:** `big-number-proof` · **Category:** stat · **Shape:** 9:16 (1080x1920) · **Length:** 3.3 s
- **From:** Our library (library/templates/big-number-proof)

## When to use it

Use it for one number the viewer must remember.

- a survey or study percentage tied to something on a page
- 'X% of people do Y' with proof
- a stat next to the mistake it is about

## How to fill it

In a pipeline, use `"template": "big-number-proof"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | number | 58 |  |
| `value_text` | text | 58% | max 4 characters |
| `number_px` | number | 440 |  |
| `source` | text | CareerBuilder survey, 2013 | max 34 characters |
| `image` | image | assets/resume.png | the document (screenshot or page render) |
| `crop_w` | number | 1800 | the image's width inside the 920x440 window (zoom) |
| `crop_x` | number | -617 |  |
| `crop_y` | number | -1543 |  |
| `crop_rot` | number | 0 |  |
| `ring` | object | {"x":288,"y":252,"w":205,"h":100} | {x,y,w,h} in window px; null for none |
| `number_at` | number | 1.1 |  |

## Style

Designed in the `warm-paper` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.27, 0.83, 1.4, 2, 2.6, 3.13 s
- `preview.webp`: looping preview, played at 1.11x
