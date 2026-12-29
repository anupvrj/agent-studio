# Stat count + card carousel

![preview](preview.webp)

Light accent-tinted room. A huge accent number counts up from 0 (expo-out, 0.45 s), a name chip with an icon pops under it, then 6 real screenshot cards fly in from both sides onto a 3D arc.

- **Id:** `stat-count-carousel` · **Category:** stat · **Shape:** 9:16 (1080x1920) · **Length:** 2.5 s
- **From:** Our library (library/templates/stat-count-carousel)

## When to use it

Use it for one number the viewer must remember.

- one big number with proof ('12,000+ components')
- size of a library, users, stars
- 'over N...' lines

## How to fill it

In a pipeline, use `"template": "stat-count-carousel"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | number | 12000 | the number the counter ends on |
| `value_text` | text | 12,000 | the end value as written (separators kept); max 7 characters |
| `prefix` | text |  | max 2 characters |
| `suffix` | text | + | max 3 characters |
| `count_seconds` | number | 0.45 |  |
| `label` | text | UI Kit | max 16 characters |
| `label_icon` | image | assets/logo-ui-kit.png |  |
| `cards` | list | ["assets/page-ui-kit-long.png","assets/page-ui-kit.png"] | 1-6 screenshots (urls); cycled to fill 6 slots; max 6 items |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.2, 0.63, 1.05, 1.5, 1.95, 2.35 s
- `preview.webp`: looping preview
