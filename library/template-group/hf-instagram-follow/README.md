# Instagram Follow (HyperFrames)

![preview](preview.webp)

Animated Instagram follow overlay with profile card and follow button Text props swap the block's on-screen words; typed or scripted text changes through "replace".

- **Id:** `hf-instagram-follow` · **Category:** social-overlay · **Shape:** 9:16 (1080x1920) · **Length:** 3 s
- **From:** HyperFrames, already fitted to our reels (library/templates/hf-instagram-follow)

## When to use it

Use it for a post, comment or follow prompt.

- follow prompt on the hook or the end
- creator handle card

## How to fill it

In a pipeline, use `"template": "hf-instagram-follow"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `display_name` | text | HeyGen | max 12 characters |
| `handle` | text | @heygen_official | max 21 characters |
| `follower_count` | text | 47.5K followers | max 20 characters |
| `btn_follow` | text | Follow | max 12 characters |
| `text` | text | Following | max 12 characters |
| `image` | image | assets/avatar.jpg |  |
| `replace` | object | {} | more text to swap anywhere in the block, including typed text inside its script: {"old text": "new text"} |
| `bg` | color | var(--c-bg) | scene background behind the block (overlays are transparent) |
| `bg_image` | image |  | optional full-frame photo behind the block |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

Recreates a real app's look. Fine for commentary and tutorials; do not use it to fake a real person's message or an endorsement.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.24, 0.75, 1.26, 1.8, 2.34, 2.82 s
- `preview.webp`: looping preview
