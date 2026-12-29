# Claude Exchange (HyperFrames)

![preview](preview.webp)

A portrait Claude-style exchange types a prompt, works through search and reasoning steps, then streams a detailed answer with citations and actions Text props swap the block's on-screen words; typed or scripted text changes through "replace".

- **Id:** `hf-claude-exchange` · **Category:** mock-ui · **Shape:** 9:16 (1080x1920) · **Length:** 12 s
- **From:** HyperFrames, already fitted to our reels (library/templates/hf-claude-exchange)

## When to use it

Use it for a chat, message or notification re-enacted.

- a Claude conversation re-enacted
- prompt tips

## How to fill it

In a pipeline, use `"template": "hf-claude-exchange"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `replace` | object | {} | more text to swap anywhere in the block, including typed text inside its script: {"old text": "new text"} |
| `bg` | color | var(--c-bg) | scene background behind the block (overlays are transparent) |
| `bg_image` | image |  | optional full-frame photo behind the block |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

Recreates a real app's look. Fine for commentary and tutorials; do not use it to fake a real person's message or an endorsement.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 1.04, 3.25, 5.46, 7.8, 10.14, 12.22 s
- `preview.webp`: looping preview, played at 2x
