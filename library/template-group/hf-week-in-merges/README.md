# Week in Merges (HyperFrames)

![preview](preview.webp)

Each author's avatar bounces across their row at a speed set by how many pull requests they merged Made for 1080x1350; scaled into the safe area of the 9:16 frame. Text props swap the block's on-screen words; typed or scripted text changes through "replace".

- **Id:** `hf-week-in-merges` · **Category:** chart · **Shape:** 9:16 (1080x1920) · **Length:** 10 s
- **From:** HyperFrames, already fitted to our reels (library/templates/hf-week-in-merges)

## When to use it

Use it for a comparison or change in numbers.

- a ranked leaderboard / bar chart
- weekly numbers

## How to fill it

In a pipeline, use `"template": "hf-week-in-merges"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | text | Week in Merges | max 19 characters |
| `replace` | object | {} | more text to swap anywhere in the block, including typed text inside its script: {"old text": "new text"} |
| `bg` | color | var(--c-bg) | scene background behind the block (overlays are transparent) |
| `bg_image` | image |  | optional full-frame photo behind the block |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.8, 2.5, 4.2, 6, 7.8, 9.4 s
- `preview.webp`: looping preview, played at 2x
