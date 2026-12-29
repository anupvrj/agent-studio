# Payoff card flip

![preview](preview.webp)

Light green room. A muted red 'before' card sits tilted behind; the green payoff card flips over in 3D with a tick badge, a sans line and a big serif key line.

- **Id:** `payoff-card-flip` · **Category:** payoff · **Shape:** 9:16 (1080x1920) · **Length:** 2.5 s
- **From:** Our library (library/templates/payoff-card-flip)

## When to use it

Use it for the moment the hook promised.

- the payoff / result line
- 'you found it first', 'it works'
- after a problem scene

## How to fill it

In a pipeline, use `"template": "payoff-card-flip"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `headline` | text | You found | max 10 characters |
| `headline_key` | text | it first | max 8 characters |
| `flip_at` | number | 0.84 | seconds: the flip (cue word) |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.2, 0.63, 1.05, 1.5, 1.95, 2.35 s
- `preview.webp`: looping preview
