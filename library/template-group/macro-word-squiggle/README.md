# Macro word with a red squiggle

![preview](preview.webp)

Paper texture fills the frame. A small grey lead-in line, then one huge word in a document font scales in; on the cue word the wrong (or key) letters turn accent and a wavy spell-check underline draws under it.

- **Id:** `macro-word-squiggle` · **Category:** kinetic-text · **Shape:** 9:16 (1080x1920) · **Length:** 2.2 s
- **From:** Our library (library/templates/macro-word-squiggle)

## When to use it

Use it for one short line said big.

- calling out a typo or a mistake
- one word that matters, shown up close
- 'look at this word' moments

## How to fill it

In a pipeline, use `"template": "macro-word-squiggle"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `paper` | image | assets/paper.jpg |  |
| `font` | text | Carlito | Carlito looks like a Word document; Inter for UI |
| `lead` | text | Attention to | max 14 characters |
| `word_before` | text | det | max 6 characters |
| `word_hit` | text | ia | the letters that turn accent; max 4 characters |
| `word_after` | text | l | max 6 characters |
| `word_px` | number | 392 | 392 fits 6 letters; ~300 for 8 |
| `hit_at` | number | 1.07 |  |
| `tag` | text | Your resume (sample) | max 22 characters |

## Style

Designed in the `warm-paper` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.18, 0.56, 0.94, 1.35, 1.76, 2.11 s
- `preview.webp`: looping preview
