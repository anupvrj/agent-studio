# Page on a desk + stamp

![preview](preview.webp)

A real page (resume, form, letter, screenshot) lies on a wooden desk; the camera swoops from a close-up out to the whole page, a small label tags it, then a big bordered stamp (Rejected, Approved, Fake...) slams on with a shake; optionally the page and stamp fly off to the right at the end.

- **Id:** `page-stamp` · **Category:** verdict · **Shape:** 9:16 (1080x1920) · **Length:** 3.4 s
- **From:** Our library (library/templates/page-stamp)

## When to use it

Use it for the conclusion.

- a verdict on a document (rejected, approved, flagged)
- 'and this is what happens' payoffs
- turning a page into a punchline

## How to fill it

In a pipeline, use `"template": "page-stamp"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `desk` | image | assets/desk.jpg |  |
| `page` | image | assets/resume.png | the page image, portrait |
| `page_w` | number | 760 |  |
| `page_top` | number | 380 |  |
| `stamp` | text | Rejected | max 10 characters |
| `good` | boolean | false | true = green stamp (Approved) |
| `stamp_top` | number | 760 |  |
| `stamp_at` | number | 1.55 |  |
| `label` | text | Yours (sample) | max 16 characters |
| `fly_out` | boolean | true |  |

## Style

Designed in the `warm-paper` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.27, 0.85, 1.44, 2.05, 2.67, 3.21 s
- `preview.webp`: looping preview, played at 1.14x
