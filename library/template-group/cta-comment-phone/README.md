# Comment-keyword CTA on a phone

![preview](preview.webp)

End card for a comment-to-DM funnel: 'Comment' + a huge accent KEYWORD; an accent panel and a real hand holding a phone rise in; on the phone the keyword types into a comment bubble, then the auto-reply and a link card pop in.

- **Id:** `cta-comment-phone` · **Category:** cta · **Shape:** 9:16 (1080x1920) · **Length:** 4.6 s
- **From:** Our library (library/templates/cta-comment-phone)

## When to use it

Use it for the last beat: comment, send or follow.

- a ManyChat-style 'comment WORD and I'll DM you' CTA
- a lead magnet ending
- any end card that sends people to a link

## How to fill it

In a pipeline, use `"template": "cta-comment-phone"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | text | Comment | max 14 characters |
| `keyword` | text | RESUME | max 8 characters |
| `keyword_px` | number | 196 |  |
| `account` | text | Your brand | max 16 characters |
| `reply` | text | Here's the resume builder | max 40 characters |
| `link` | text | yourbrand.com | max 20 characters |
| `link_image` | image |  | optional small preview image in the link card |
| `hand` | image | assets/hand-phone-cutout.png |  |
| `hand_photo` | image | assets/hand-phone-blank.jpg |  |

## Style

Designed in the `warm-paper` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.37, 1.17, 1.96, 2.8, 3.64, 4.39 s
- `preview.webp`: looping preview, played at 1.56x
