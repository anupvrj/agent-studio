# AI Chat Reveal (HyperFrames)

![preview](preview.webp)

A question is typed on a rising keyboard, sent, and answered by an AI that streams its reply word by word on a measured token rhythm - thinking dot, uneven bursts, bulleted list - before the app cuts to a branded closing card Text props swap the block's on-screen words; typed or scripted text changes through "replace".

- **Id:** `hf-ai-chat-reveal` · **Category:** mock-ui · **Shape:** 9:16 (1080x1920) · **Length:** 12 s
- **From:** HyperFrames, already fitted to our reels (library/templates/hf-ai-chat-reveal)

## When to use it

Use it for a chat, message or notification re-enacted.

- showing a prompt and an AI answer
- AI tool explainers

## How to fill it

In a pipeline, use `"template": "hf-ai-chat-reveal"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | text | AI Chat Reveal | max 19 characters |
| `acr_clock` | text | 11:42 | max 12 characters |
| `acr_htitle` | text | Assistant | max 12 characters |
| `acr_bubble` | text | How do I turn my HTML into real video? | max 50 characters |
| `acr_ph` | text | Ask anything | max 16 characters |
| `acr_sug` | text | How | max 12 characters |
| `acr_sug_2` | text | Can | max 12 characters |
| `acr_sug_3` | text | My | max 12 characters |
| `acr_ecsub` | text | Open-source video rendering — write HTML, ship… | max 88 characters |
| `acr_ecfoot` | text | HYPERFRAMES.HEYGEN.COM | max 29 characters |
| `replace` | object | {} | more text to swap anywhere in the block, including typed text inside its script: {"old text": "new text"} |
| `bg` | color | var(--c-bg) | scene background behind the block (overlays are transparent) |
| `bg_image` | image |  | optional full-frame photo behind the block |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.96, 3, 5.04, 7.2, 9.36, 11.28 s
- `preview.webp`: looping preview, played at 2x
