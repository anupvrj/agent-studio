# Numbered word stack with proof

![preview](preview.webp)

Dark stage over a blurred real page. 2-3 big serif words stack down the frame ('Find. / Prove. / Fix.'); each rises on its cue word and a proof strip (a real screenshot crop or a text line) pops under it with a red, amber or green ring.

- **Id:** `word-stack-reveal` · **Category:** list · **Shape:** 9:16 (1080x1920) · **Length:** 4 s
- **From:** Our library (library/templates/word-stack-reveal)

## When to use it

Use it for a few items, one by one.

- a 3-step method said as three words
- numbered list reveal with evidence per step
- rule of three

## How to fill it

In a pipeline, use `"template": "word-stack-reveal"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | list | [{"word":"Find.","image":"assets/page-safe-check.png","posi… | max 3 items |
| `bg_image` | image | assets/terminal-safe-check.png |  |
| `top` | number | 306 |  |
| `gap` | number | 300 |  |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
