# Flowchart Vertical (HyperFrames)

![preview](preview.webp)

Portrait animated decision tree with SVG connectors, sticky-note nodes, cursor interaction, and typing correction Made for 1440x2560; scaled into the safe area of the 9:16 frame. Text props swap the block's on-screen words; typed or scripted text changes through "replace".

- **Id:** `hf-flowchart-vertical` · **Category:** diagram · **Shape:** 9:16 (1080x1920) · **Length:** 7 s
- **From:** HyperFrames, already fitted to our reels (library/templates/hf-flowchart-vertical)

## When to use it

Use it for steps or a decision path.

- a vertical flowchart of steps
- a decision path

## How to fill it

In a pipeline, use `"template": "hf-flowchart-vertical"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | text | Flowchart Vertical | max 24 characters |
| `label_yes` | text | Yes | max 12 characters |
| `label_not_sure` | text | Not sure | max 12 characters |
| `node_root` | text | Should I learn to code? | max 30 characters |
| `python_text` | text | Start with Pythom | max 23 characters |
| `node_nocode` | text | Try no-code first | max 23 characters |
| `node_website` | text | Build a personal website | max 32 characters |
| `node_course` | text | Take a free intro course | max 32 characters |
| `cursor_tag` | text | You | max 12 characters |
| `emoji_thumb` | text | 👍 | max 12 characters |
| `replace` | object | {} | more text to swap anywhere in the block, including typed text inside its script: {"old text": "new text"} |
| `bg` | color | var(--c-bg) | scene background behind the block (overlays are transparent) |
| `bg_image` | image |  | optional full-frame photo behind the block |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.56, 1.75, 2.94, 4.2, 5.46, 6.58 s
- `preview.webp`: looping preview, played at 2x
