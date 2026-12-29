# Share-Sheet Carousel (HyperFrames)

![preview](preview.webp)

A share sheet springs up from the bottom of the phone and cycles previews inside its card on a fast cut rhythm while the blurred ground swaps behind it, ending on an accept tap Text props swap the block's on-screen words; typed or scripted text changes through "replace".

- **Id:** `hf-share-sheet-carousel` · **Category:** mock-ui · **Shape:** 9:16 (1080x1920) · **Length:** 4 s
- **From:** HyperFrames, already fitted to our reels (library/templates/hf-share-sheet-carousel)

## When to use it

Use it for a chat, message or notification re-enacted.

- "send this to a friend" share prompt
- carousel of slides

## How to fill it

In a pipeline, use `"template": "hf-share-sheet-carousel"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | text | Share-Sheet Carousel | max 26 characters |
| `ssc_title` | text | Share | max 12 characters |
| `text` | text | HyperFrames | max 15 characters |
| `ssc_strip_text` | text | OPEN-SOURCE VIDEO ENGINE · SHIP FROM HTML | max 54 characters |
| `ssc_decline` | text | Decline | max 12 characters |
| `ssc_accept` | text | Accept | max 12 characters |
| `image` | image | assets/slide-01.jpg |  |
| `image2` | image | assets/slide-02.jpg |  |
| `image3` | image | assets/slide-03.jpg |  |
| `image4` | image | assets/slide-04.jpg |  |
| `image5` | image | assets/slide-01.jpg |  |
| `image6` | image | assets/slide-02.jpg |  |
| `image7` | image | assets/slide-03.jpg |  |
| `image8` | image | assets/slide-04.jpg |  |
| `image9` | image | assets/hyperframes-logo-black.svg |  |
| `replace` | object | {} | more text to swap anywhere in the block, including typed text inside its script: {"old text": "new text"} |
| `bg` | color | var(--c-bg) | scene background behind the block (overlays are transparent) |
| `bg_image` | image |  | optional full-frame photo behind the block |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
