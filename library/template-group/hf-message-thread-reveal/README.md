# Message Thread Reveal (HyperFrames)

![preview](preview.webp)

A full text conversation plays out on a phone - bubbles popping in, typing indicators, a shared link card, emoji, delivered receipts - with the whole thread scrolling up beat by beat until a closing card lands. The complete chat ad-template, measured message by message Text props swap the block's on-screen words; typed or scripted text changes through "replace".

- **Id:** `hf-message-thread-reveal` · **Category:** mock-ui · **Shape:** 9:16 (1080x1920) · **Length:** 12 s
- **From:** HyperFrames, already fitted to our reels (library/templates/hf-message-thread-reveal)

## When to use it

Use it for a chat, message or notification re-enacted.

- a text message story
- DM screenshots re-enacted

## How to fill it

In a pipeline, use `"template": "hf-message-thread-reveal"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | text | Message Thread Reveal | max 28 characters |
| `mtr_sb_time` | text | 9:41 | max 12 characters |
| `mtr_hdr_badge` | text | 12 | max 12 characters |
| `mtr_message_question` | text | what r u using for the launch video?? | max 49 characters |
| `mtr_message_teaser` | text | wait look 👀 | max 16 characters |
| `delivered` | text | Delivered | max 12 characters |
| `cardtitle` | text | HyperFrames \| Write HTML, render pixel-perfect video | max 68 characters |
| `carddomain` | text | hyperframes.heygen.com | max 29 characters |
| `mtr_message_reaction` | text | OMG IT'S HTML | max 17 characters |
| `mtr_message_emoji` | text | 🤯🤯🤯 | max 12 characters |
| `mtr_message_benefit` | text | renders in 4K. no editor | max 32 characters |
| `mtr_message_discovery` | text | where did u find this | max 28 characters |
| `mtr_message_source` | text | on heygen | max 12 characters |
| `mtr_message_workflow` | text | u just write plain html tags | max 37 characters |
| `image` | image | assets/card-image.jpg |  |
| `image2` | image | assets/hyperframes-logo-black.svg |  |
| `replace` | object | {} | more text to swap anywhere in the block, including typed text inside its script: {"old text": "new text"} |
| `bg` | color | var(--c-bg) | scene background behind the block (overlays are transparent) |
| `bg_image` | image |  | optional full-frame photo behind the block |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 1.2, 3.75, 6.3, 9, 11.7, 14.1 s
- `preview.webp`: looping preview, played at 2x
