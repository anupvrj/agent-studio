# Photo + huge stat

![preview](preview.webp)

A full-bleed real photo with a dark fade on the left; a huge white number punches in on its cue, then its unit word and a small source line; an optional white tag points at something in the photo. The number pulses once to land the point.

- **Id:** `photo-big-stat` · **Category:** stat · **Shape:** 9:16 (1080x1920) · **Length:** 4 s
- **From:** Our library (library/templates/photo-big-stat)

## When to use it

Use it for one number the viewer must remember.

- a striking research number (7 seconds, 3x, 90%)
- a stat with a cited source
- putting a number on a real-world moment

## How to fill it

In a pipeline, use `"template": "photo-big-stat"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `image` | image | assets/recruiter.jpg | a portrait photo; keep the subject right of centre |
| `image_w` | number | 1254 |  |
| `image_x` | number | -88 |  |
| `image_y` | number | -10 |  |
| `number` | text | 7 | max 3 characters |
| `number_px` | number | 560 | 560 for 1 character, ~380 for 2-3 |
| `unit` | text | seconds | max 12 characters |
| `source_html` | text | Ladders eye-tracking<br>study, 2018 | source line; <br> allowed; max 50 characters |
| `number_at` | number | 1.4 |  |
| `tag` | text | Your resume (sample) | empty for none; max 20 characters |
| `tag_x` | number | 548 |  |
| `tag_y` | number | 1040 |  |
| `tag_at` | number | 2.8 |  |

## Style

Designed in the `warm-paper` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
