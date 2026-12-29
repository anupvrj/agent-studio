# Two photo panels compare (then flip)

![preview](preview.webp)

Two tall rounded photo panels side by side with name tags: the left person in an accent panel, the right one greyed in a stone panel. On the cue the right panel fills with the accent and its person comes into colour - 'you can be them'.

- **Id:** `split-photo-compare` · **Category:** before-after · **Shape:** 9:16 (1080x1920) · **Length:** 2.8 s
- **From:** Our library (library/templates/split-photo-compare)

## When to use it

Use it for old way against new way.

- them vs you, before vs after with people
- two products or two choices side by side
- the turn from problem to promise

## How to fill it

In a pipeline, use `"template": "split-photo-compare"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `left_image` | image | assets/friend-cutout.png |  |
| `left_w` | number | 1360 |  |
| `left_x` | number | -490 |  |
| `left_y` | number | 0 |  |
| `right_image` | image | assets/you-cutout.png |  |
| `right_w` | number | 1180 |  |
| `right_x` | number | -239 |  |
| `right_y` | number | -530 |  |
| `left_label` | text | Your friend | max 12 characters |
| `right_label` | text | You | max 12 characters |
| `turn` | boolean | true | colour the right panel on turn_at |
| `turn_at` | number | 1.7 |  |

## Style

Designed in the `warm-paper` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.23, 0.71, 1.19, 1.7, 2.21, 2.66 s
- `preview.webp`: looping preview
