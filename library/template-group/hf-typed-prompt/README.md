# Typed Prompt

![preview](preview.webp)

A prompt line types itself in chunked human cadence behind a deterministic blinking caret, with optional backspace-and-retype correction of the final word.

- **Id:** `hf-typed-prompt` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: typed-prompt)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`typed-prompt.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="typed-prompt.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | Generate a product launch video | The prompt that gets typed. |
| `prompt_glyph` | string | > | Leading glyph before the typed line. Empty string hides it. |
| `cadence` | enum: uniform, human | human | Keystroke rhythm: uniform fixed steps or seeded human chunks. |
| `caret` | enum: blink, solid | blink | Blink runs integer sine cycles during typing then goes solid. |
| `correction` | string |  | Mistyped word typed in place of the final word, then backspaced and corrected. Empty disables. |
| `cues` | string |  | Comma-separated seconds relative to mount start; cue N anchors the start of word N. Empty uses the authored rhythm. |
| `accent` | enum: green, blue, violet | green | Color of the prompt glyph and caret. |
| `exit` | enum: none, fade, up | none | Outgoing transition. Frame roots own transitions; none holds the end frame. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
