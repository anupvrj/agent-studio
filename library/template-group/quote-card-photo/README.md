# Quote card over a photo or clip

![preview](preview.webp)

A full-frame real photo or muted b-roll clip; a white quote card rises into the lower half, a marker sweeps across the key phrase, and a small tag names the source (whose words, which document).

- **Id:** `quote-card-photo` · **Category:** quote · **Shape:** 9:16 (1080x1920) · **Length:** 3 s
- **From:** Our library (library/templates/quote-card-photo)

## When to use it

Use it for somebody's words.

- quoting a line from a document, review, post or person
- showing what someone wrote or said over b-roll
- a testimonial

## How to fill it

In a pipeline, use `"template": "quote-card-photo"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `video` | video |  | a muted 9:16 clip; empty to use the image |
| `image` | image | assets/recruiter-reads.jpg |  |
| `before` | text |  | max 40 characters |
| `mark` | text | Frontend developer. | the highlighted key phrase; max 30 characters |
| `after` | text | Built three apps used by four hundred students. | max 80 characters |
| `label` | text | Friend's resume (sample) | max 24 characters |
| `card_top` | number | 1000 | keep the card bottom above y 1500 |
| `card_at` | number | 1.6 |  |

## Style

Designed in the `warm-paper` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.24, 0.75, 1.26, 1.8, 2.34, 2.82 s
- `preview.webp`: looping preview
