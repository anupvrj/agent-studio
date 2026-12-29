# Notes Reveal (HyperFrames)

![preview](preview.webp)

A personal note is typed character by character in a notes app - caret riding every letter, the page scrolling up on measured settle curves as each line lands - then cuts to a hand-lettered paper card with a marker headline and a ticked checklist Text props swap the block's on-screen words; typed or scripted text changes through "replace".

- **Id:** `hf-notes-reveal` · **Category:** mock-ui · **Shape:** 9:16 (1080x1920) · **Length:** 12 s
- **From:** HyperFrames, already fitted to our reels (library/templates/hf-notes-reveal)

## When to use it

Use it for a chat, message or notification re-enacted.

- a notes-app list typed out
- a checklist or plan

## How to fill it

In a pipeline, use `"template": "hf-notes-reveal"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | text | Notes Reveal | max 16 characters |
| `hl1` | text | THE POWER | max 12 characters |
| `hl2` | text | OF | max 12 characters |
| `cl_label` | text | RENDER | max 12 characters |
| `cl_value` | text | IN 4K | max 12 characters |
| `cl_label_2` | text | SHIP | max 12 characters |
| `cl_value_2` | text | TODAY | max 12 characters |
| `brand_domain` | text | hyperframes.heygen.com | max 29 characters |
| `sb_time` | text | 9:41 | max 12 characters |
| `title_l1` | text | Things nobody told me | max 28 characters |
| `title_l2` | text | about video. | max 16 characters |
| `sug` | text | The | max 12 characters |
| `sug_2` | text | My | max 12 characters |
| `key` | text | 123 | max 12 characters |
| `image` | image | assets/hyperframes-logo-black.svg |  |
| `replace` | object | {} | more text to swap anywhere in the block, including typed text inside its script: {"old text": "new text"} |
| `bg` | color | var(--c-bg) | scene background behind the block (overlays are transparent) |
| `bg_image` | image |  | optional full-frame photo behind the block |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 1.2, 3.75, 6.3, 9, 11.7, 14.1 s
- `preview.webp`: looping preview, played at 2x
