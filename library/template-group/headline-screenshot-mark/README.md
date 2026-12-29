# Headline + screenshot with marker

![preview](preview.webp)

Light tinted room. A sans headline lands, a real screenshot card slides up from below, then the big serif key line lands and marker highlights wipe across the exact lines on the screenshot that prove it.

- **Id:** `headline-screenshot-mark` · **Category:** screenshot · **Shape:** 9:16 (1080x1920) · **Length:** 3 s
- **From:** Our library (library/templates/headline-screenshot-mark)

## When to use it

Use it for a real page with the key part marked.

- a claim backed by a real page or README
- problem statement with evidence
- 'X = Y' one-liners

## How to fill it

In a pipeline, use `"template": "headline-screenshot-mark"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `headline` | text | Old docs = | max 12 characters |
| `headline_key` | text | old code | max 9 characters |
| `image` | image | assets/phone-docs-kit.png | screenshot; crop it with image_position / image_size |
| `image_position` | text | -128.8px -2168.8px |  |
| `image_size` | text | 1170.7px auto |  |
| `marks` | list | [{"x":553,"y":328,"w":287,"h":73},{"x":53,"y":398,"w":199,"… | highlight boxes in card pixels (card is 960x486); max 4 items |
| `key_at` | number | 1.3 | seconds: when the key line lands (cue word) |
| `tint_var` | text | --c-bad | room tint: problem, explain, fix, favourite |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.24, 0.75, 1.26, 1.8, 2.34, 2.82 s
- `preview.webp`: looping preview
