# Blur-in words + black key box

![preview](preview.webp)

A line high on the frame (y ~262, under the top safe zone). Each word blurs up into place as it is spoken, earlier words fade to grey, and the key word sits in a black rounded box that pops in. Clean and modern; suits white UI scenes with action in the middle.

- **Id:** `caption-blackbox` · **Category:** caption · **Shape:** 9:16 (1080x1920) · **Length:** 1.2 s
- **From:** Our library (library/templates/caption-blackbox)

## When to use it

Use it for spoken words on screen, for the whole reel.

- white / grid UI reels (LinkedIn, SaaS)
- scenes whose action is in the middle or bottom
- fast talking-head style captions

## How to fill it

In a pipeline, use `"template": "caption-blackbox"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `top` | number | 262 | keep >= 230 (Instagram top safe zone) |
| `past` | color | #73767d | colour of words already spoken |

## Style

Designed in the `anti-jobs` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.09, 0.29, 0.49, 0.7, 0.91, 1.07 s
- `preview.webp`: looping preview
