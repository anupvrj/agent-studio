# Pill grid list

![preview](preview.webp)

Dark stage. 2-6 big coloured pills, each one word, pop in (scale 0.6 to 1, back-out) on their spoken words in a 2-column grid; the camera settles from 1.12 to 1.

- **Id:** `pill-grid` · **Category:** list · **Shape:** 9:16 (1080x1920) · **Length:** 2.4 s
- **From:** Our library (library/templates/pill-grid)

## When to use it

Use it for a few items, one by one.

- a list of steps or stages said fast
- workflow words (spec, plan, build...)
- a set of features in one breath

## How to fill it

In a pipeline, use `"template": "pill-grid"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | list | [{"text":"Spec","color":"#4285F4"},{"text":"Plan","color":"… | max 6 items |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.19, 0.6, 1.02, 1.45, 1.89, 2.27 s
- `preview.webp`: looping preview
