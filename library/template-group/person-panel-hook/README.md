# Two people hook (winner vs you)

![preview](preview.webp)

Cream paper. A 2-3 line headline ending in an accent phrase sits over two photo cut-outs: the winner big in an accent panel with a ringing 'Interview call' card, the other person greyed out in a small stone panel. A 'No calls' stamp slams on the cue word.

- **Id:** `person-panel-hook` · **Category:** hook · **Shape:** 9:16 (1080x1920) · **Length:** 3 s
- **From:** Our library (library/templates/person-panel-hook)

## When to use it

Use it for the first 1-3 seconds, to state the promise or the tension.

- an opening that contrasts two people (friend vs you, them vs us)
- 'why X got Y and you didn't' hooks
- a person-led story opener

## How to fill it

In a pipeline, use `"template": "person-panel-hook"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `lines` | list | ["Why your friend","got the interview"] | max 2 items |
| `accent` | text | call, not you | last headline line, in the accent colour; max 18 characters |
| `title_px` | number | 112 |  |
| `winner_image` | image | assets/friend-cutout.png | a transparent cut-out (PNG) of the winner, ~3:2 |
| `winner_w` | number | 1290 |  |
| `winner_x` | number | -268 |  |
| `other_image` | image | assets/you-cutout.png | a transparent cut-out of the other person, shown greyed |
| `other_w` | number | 930 |  |
| `other_x` | number | -233 |  |
| `other_y` | number | -242 |  |
| `call_title` | text | Interview call | max 15 characters |
| `call_sub` | text | Your friend | max 14 characters |
| `other_label` | text | You | max 8 characters |
| `stamp` | text | No calls | empty for no stamp; max 9 characters |
| `stamp_at` | number | 1.8 |  |

## Style

Designed in the `warm-paper` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.24, 0.75, 1.26, 1.8, 2.34, 2.82 s
- `preview.webp`: looping preview
