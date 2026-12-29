# Zoom through

![preview](preview.webp)

The outgoing scene rushes toward the camera with a blur; the next scene lands from 1.35x with a blur that clears (expo out). The house cut of the Claude skills reel.

- **Id:** `transition-zoom-through` · **Category:** transition · **Shape:** 9:16 (1080x1920) · **Length:** 3 s
- **From:** Our library (library/templates/transition-zoom-through)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- energy cuts inside a list
- going deeper into one thing
- hook to body

## How to fill it

In a pipeline, use `"template": "transition-zoom-through"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

It has no named settings.

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.24, 0.75, 1.26, 1.8, 2.34, 2.82 s
- `preview.webp`: looping preview
