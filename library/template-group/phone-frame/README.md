# iPhone frame with a real screen

![preview](preview.webp)

White grid paper. A realistic iPhone (buttons, dynamic island, status bar, optional URL pill) rises into frame; its screen shows a real phone capture, which can scroll on a cue, and an optional tap ring pulses where the finger taps.

- **Id:** `phone-frame` · **Category:** device · **Shape:** 9:16 (1080x1920) · **Length:** 2.6 s
- **From:** Our library (library/templates/phone-frame)

## When to use it

Use it for an app inside a phone.

- showing an app or site on mobile
- a screen recording in a device
- 'open your phone and...' steps

## How to fill it

In a pipeline, use `"template": "phone-frame"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `screen` | image | assets/phone-docs-kit.png | a tall phone capture, ~685 px wide when shown |
| `url` | text | yourproject.com/docs-kit | max 28 characters |
| `clock` | text | 10:42 | max 5 characters |
| `phone_top` | number | 490 |  |
| `scroll` | object | {"from":0,"to":900,"at":0.8} | {from, to, at}: scroll the screen (px) from 'at' seconds to the end; null for none |
| `tap` | object | null | {x, y, at}: a tap ring at frame px x,y (top-left of a 120 px ring) |
| `cam_end` | number | 1.02 |  |

## Style

Designed in the `anti-jobs` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

A <video> cannot sit inside a scene in HyperFrames, so the screen is a still (a tall capture that scrolls). For a screen recording use quote-card-photo's video background or a custom scene with the video lifted to its own clip.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.21, 0.67, 1.12, 1.6, 2.08, 2.51 s
- `preview.webp`: looping preview
