# Checklist / comparison table with ticks

![preview](preview.webp)

Light green-tinted room. A dark GitHub-style table card slides in from the left on a slight 3D turn; a green tick (or red cross for rows marked bad) pops beside each row, 0.1 s apart.

- **Id:** `checklist-ticks` · **Category:** table · **Shape:** 9:16 (1080x1920) · **Length:** 2 s
- **From:** Our library (library/templates/checklist-ticks)

## When to use it

Use it for a small table.

- commands or features that all work
- comparison: what X has vs lacks (bad rows get a cross)
- a process with 2-5 steps checked off

## How to fill it

In a pipeline, use `"template": "checklist-ticks"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `header` | text |  | max 34 characters |
| `rows` | list | [{"label":"Define what to… | max 5 items |
| `row_h` | number | 196 | row height in px (keep rows x row_h under ~800) |
| `ticks_at` | number | 0.64 |  |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.16, 0.5, 0.84, 1.2, 1.56, 1.88 s
- `preview.webp`: looping preview
