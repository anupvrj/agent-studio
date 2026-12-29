# Before vs after cards

![preview](preview.webp)

Red/green split-tinted room. The 'without' card (cross + title + bullets) slides in from the left and marker highlights wipe over its worst lines; then the 'with' card rises from below with a green ring and a logo tile pops on its corner.

- **Id:** `before-after-cards` · **Category:** comparison · **Shape:** 9:16 (1080x1920) · **Length:** 3.7 s
- **From:** Our library (library/templates/before-after-cards)

## When to use it

Use it for two options side by side.

- without X vs with X
- old way vs new way
- problem then fix in one scene

## How to fill it

In a pipeline, use `"template": "before-after-cards"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `before_title` | text | Without Docs Kit | max 22 characters |
| `before_lines` | list | [{"text":"Code examples are a year out of… | max 4 items |
| `after_title` | text | With Docs Kit | max 22 characters |
| `after_lines` | list | ["Pulls current docs from the source","and hands them to… | max 3 items |
| `logo` | image | assets/logo-docs-kit.png |  |
| `marks_at` | number | 1.31 |  |
| `after_at` | number | 2.47 |  |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.3, 0.94, 1.57, 2.25, 2.93, 3.52 s
- `preview.webp`: looping preview, played at 1.25x
