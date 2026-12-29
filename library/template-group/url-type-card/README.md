# URL card typing

![preview](preview.webp)

White grid paper. A Safari-style URL card; letters are typed one by one in front of the caret while the rest of the URL shifts right, then the typed part is selected (black highlight) and the caret blinks. Optional black hook pill at the top and a screenshot card below.

- **Id:** `url-type-card` · **Category:** browser · **Shape:** 9:16 (1080x1920) · **Length:** 2.2 s
- **From:** Our library (library/templates/url-type-card)

## When to use it

Use it for a web page or a link.

- a URL trick ('add X before the link')
- typing a site or command
- hook that starts with an action on screen

## How to fill it

In a pipeline, use `"template": "url-type-card"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `chars` | list | ["a","n","t","i",".","j","o","b","s","/"] | the typed text, one character per item; max 18 items |
| `rest` | text | https://www.linkedin.com/jobs | max 40 characters |
| `hook_pill` | text | Skip Easy Apply · email who hires | max 40 characters |
| `page` | image |  |  |
| `page_h` | number | 640 |  |
| `type_at` | number | 0 |  |
| `type_every` | number | 0.133 |  |

## Style

Designed in the `anti-jobs` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.18, 0.56, 0.94, 1.35, 1.76, 2.11 s
- `preview.webp`: looping preview
