# Logo card fan

![preview](preview.webp)

Dark stage. A bold headline, a hero logo tile pops, then 2-5 logo cards fan out from behind it. The last card can be a blurred, glowing mystery; the others dim when the serif key line lands.

- **Id:** `logo-card-fan` · **Category:** list · **Shape:** 9:16 (1080x1920) · **Length:** 4.2 s
- **From:** Our library (library/templates/logo-card-fan)

## When to use it

Use it for a few items, one by one.

- 'N tools / skills / apps' hook
- introducing the set the video walks through
- teasing a favourite (#5)

## How to fill it

In a pipeline, use `"template": "logo-card-fan"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `headline` | text | 5 skills. | max 10 characters |
| `headline_key` | text | #5 is my favourite | max 20 characters |
| `cards` | list | [{"image":"assets/page-agent-skills.png","bg":"#ffffff"},{"… | max 5 items |
| `mystery_last` | boolean | true |  |
| `dim_at` | number | 2.45 | seconds into the scene when the key line lands and the other cards dim (cue word) |
| `hero_logo` | image | assets/claude.svg | a one-colour mark (svg or png with alpha), drawn cream on the tile |
| `hero_bg` | color | linear-gradient(160deg,#E88B69,#D97757 45%,#B9583A) |  |
| `hero_bg_glow` | color | #D97757 |  |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.34, 1.06, 1.78, 2.55, 3.31, 3.99 s
- `preview.webp`: looping preview, played at 1.42x
