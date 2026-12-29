# AI Answer Rank (HyperFrames)

![preview](preview.webp)

Is your brand in the AI answer? A question types into a chat card, the assistant answers with a ranked list of three picks, then re-ranks: the promoted brand slides into its slot, the picks below step down, and the brand row lands with the one accent highlight and a check. For answer-engine and AI-visibility marketing Made for 1080x1080; scaled into the safe area of the 9:16 frame. Text props swap the block's on-screen words; typed or scripted text changes through "replace".

- **Id:** `hf-ai-answer-rank` · **Category:** mock-ui · **Shape:** 9:16 (1080x1920) · **Length:** 5 s
- **From:** HyperFrames, already fitted to our reels (library/templates/hf-ai-answer-rank)

## When to use it

Use it for a chat, message or notification re-enacted.

- AI search answer with a ranked list
- brand visibility in AI

## How to fill it

In a pipeline, use `"template": "hf-ai-answer-rank"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | text | AI Answer Rank | max 19 characters |
| `aar_sizer` | text | What's the best CRM for a small team? | max 49 characters |
| `aar_lead_text` | text | Here are the top picks: | max 30 characters |
| `aar_mono` | text | BA | max 12 characters |
| `aar_name` | text | Brand A | max 12 characters |
| `aar_mono_2` | text | BB | max 12 characters |
| `aar_name_2` | text | Brand B | max 12 characters |
| `aar_mono_3` | text | BC | max 12 characters |
| `aar_name_3` | text | Brand C | max 12 characters |
| `aar_mono_4` | text | YB | max 12 characters |
| `aar_name_4` | text | Your brand | max 13 characters |
| `replace` | object | {} | more text to swap anywhere in the block, including typed text inside its script: {"old text": "new text"} |
| `bg` | color | var(--c-bg) | scene background behind the block (overlays are transparent) |
| `bg_image` | image |  | optional full-frame photo behind the block |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
