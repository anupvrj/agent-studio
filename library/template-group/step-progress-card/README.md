# Step progress card (agent at work)

![preview](preview.webp)

White grid paper. An app card ('X is on it' + red live timer) slides up with grey skeleton rows; each numbered step pops in over its skeleton with a coloured icon tile, title, sub line and a spinning loader, and can turn done with a green tick.

- **Id:** `step-progress-card` · **Category:** steps · **Shape:** 9:16 (1080x1920) · **Length:** 2.6 s
- **From:** Our library (library/templates/step-progress-card)

## When to use it

Use it for progress through a process.

- an AI agent or tool doing steps for you
- a process in 2-4 steps
- 'it does three things'

## How to fill it

In a pipeline, use `"template": "step-progress-card"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | text | antijob is on it | max 22 characters |
| `subtitle` | text | linkedin.com/jobs/view/4488... | max 30 characters |
| `timer` | text | 0:01 | max 5 characters |
| `card_top` | number | 560 |  |
| `steps` | list | [{"title":"Reading the job… | max 4 items |
| `steps_at` | number | 0.725 |  |
| `step_gap` | number | 0.2 |  |

## Style

Designed in the `anti-jobs` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.21, 0.67, 1.12, 1.6, 2.08, 2.51 s
- `preview.webp`: looping preview
