# Hook punch (blackout question)

![preview](preview.webp)

Black room over a frozen, greyed screen. A heavy centred line rises, then 1-3 key words in huge serif italic punch in on the cue word. Works as the opening hook or a pattern-breaking question mid-video.

- **Id:** `hook-punch-question` · **Category:** hook · **Shape:** 9:16 (1080x1920) · **Length:** 2.1 s
- **From:** Our library (library/templates/hook-punch-question)

## When to use it

Use it for the first 1-3 seconds, to state the promise or the tension.

- opening hook in 1.5 s
- the turn: 'But has anyone...?'
- a dramatic question or claim

## How to fill it

In a pipeline, use `"template": "hook-punch-question"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `line` | text | Has anyone<br>tried to | use <br> for the line break; max 26 characters |
| `key` | text | hack it? | max 9 characters |
| `key_px` | number | 312 | lower for longer key words (200 fits ~9 chars) |
| `line_at` | number | 0.3 |  |
| `key_at` | number | 1.4 | seconds: the cue word of the key |
| `bg_image` | image | assets/page-ui-kit.png | screen that freezes behind; empty for plain black |
| `bg_position` | text | -744px -1003.5px |  |
| `bg_size` | text | 4325.4px auto |  |
| `glow_var` | text | --c-bad |  |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.17, 0.54, 0.91, 1.3, 1.69, 2.04 s
- `preview.webp`: looping preview
