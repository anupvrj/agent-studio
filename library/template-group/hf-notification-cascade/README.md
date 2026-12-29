# Notification Cascade (HyperFrames)

![preview](preview.webp)

Phone notifications land one after another and stack up the screen, each banner pushing the pile down as it arrives, before the whole stack lifts away into a closing card Text props swap the block's on-screen words; typed or scripted text changes through "replace".

- **Id:** `hf-notification-cascade` · **Category:** mock-ui · **Shape:** 9:16 (1080x1920) · **Length:** 8 s
- **From:** HyperFrames, already fitted to our reels (library/templates/hf-notification-cascade)

## When to use it

Use it for a chat, message or notification re-enacted.

- many notifications piling up
- overwhelm / social proof

## How to fill it

In a pipeline, use `"template": "hf-notification-cascade"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | text | Notification Cascade | max 26 characters |
| `text` | text | Show less | max 12 characters |
| `nc_title` | text | New render | max 13 characters |
| `nc_subtitle` | text | Launch video is ready. | max 29 characters |
| `nc_now` | text | NOW | max 12 characters |
| `nc_credit` | text | HyperFrames | max 15 characters |
| `nc_subtitle_2` | text | All checks passed. | max 24 characters |
| `nc_subtitle_3` | text | 4K render done in 92s. | max 29 characters |
| `nc_subtitle_4` | text | Published to the catalog. | max 33 characters |
| `nc_ec_top` | text | SHIP VIDEO | max 13 characters |
| `nc_ec_accent` | text | FROM HTML | max 12 characters |
| `nc_ec_footer` | text | hyperframes.heygen.com | max 29 characters |
| `image` | image | assets/desk-backdrop.jpg |  |
| `image2` | image | assets/hyperframes-logo-white.svg |  |
| `replace` | object | {} | more text to swap anywhere in the block, including typed text inside its script: {"old text": "new text"} |
| `bg` | color | var(--c-bg) | scene background behind the block (overlays are transparent) |
| `bg_image` | image |  | optional full-frame photo behind the block |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.64, 2, 3.36, 4.8, 6.24, 7.52 s
- `preview.webp`: looping preview, played at 2x
