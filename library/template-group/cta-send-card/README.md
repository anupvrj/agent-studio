# CTA: send to a friend (loop)

![preview](preview.webp)

End card. 'Send this to / a friend' headline, the reel's own first frame as a tilted phone card with two ghost copies, a send button pops, a 'Follow for more' pill rises and pulses; in the last 0.5 s everything fades and the card zooms flat to fill the frame, so the reel loops into its first frame.

- **Id:** `cta-send-card` · **Category:** cta · **Shape:** 9:16 (1080x1920) · **Length:** 4.5 s
- **From:** Our library (library/templates/cta-send-card)

## When to use it

Use it for the last beat: comment, send or follow.

- last scene (share trigger + follow)
- seamless loop back to the hook

## How to fill it

In a pipeline, use `"template": "cta-send-card"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `headline` | text | Send this to | max 13 characters |
| `headline_key` | text | a friend | max 9 characters |
| `follow` | text | Follow for more AI tips | max 24 characters |
| `frame` | image | assets/loop-frame1.png | a PNG of the reel's first frame (snapshot at 0.05 s) |
| `follow_at` | number | 1.99 |  |
| `loop` | boolean | true | zoom the card flat at the end to loop into the first frame |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
