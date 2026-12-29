# Blur swap

![preview](preview.webp)

A soft cross-blur: the outgoing scene fades out through a blur and the next one fades in from a blur, with a slight scale. The calm cut of the LinkedIn reel.

- **Id:** `transition-blur-swap` · **Category:** transition · **Shape:** 9:16 (1080x1920) · **Length:** 3 s
- **From:** Our library (library/templates/transition-blur-swap)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- calm explainer cuts
- between two UI screens
- talking points that follow on

## How to fill it

In a pipeline, use `"template": "transition-blur-swap"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

It has no named settings.

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.24, 0.75, 1.26, 1.8, 2.34, 2.82 s
- `preview.webp`: looping preview
