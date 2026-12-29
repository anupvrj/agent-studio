# Caret Swap

![preview](preview.webp)

A gradient caret expands over one phrase, collapses to the left, then types its replacement with a blinking caret.

- **Id:** `hf-caret-swap` · **Category:** kinetic-text · **Shape:** 16:9 (1280x720) · **Length:** 3.33 s
- **From:** HyperFrames registry (HyperFrames registry: caret-swap)

## When to use it

Use it for one short line said big.

- emphasize

## How to fill it

`caret-swap.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="caret-swap.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `from_text` | string | Executing it? | The phrase covered by the expanding caret. |
| `to_text` | string | That's where everyone quits | The replacement phrase, typed one character at a time. |
| `font_size` | number | 72 | Maximum size in pixels. Both phrases shrink together to fit the host. |
| `font_weight` | enum: 400, 500, 600, 700 | 400 | Weight used by both phrases. Every option is included in the bundled Geist font. |
| `color` | color | #171717 | Color of both phrases. |
| `caret_color` | color | #FF4DAA | Top color of the caret gradient. |
| `caret_color_end` | color | #8A5CF6 | Bottom color of the caret gradient. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.27, 0.83, 1.4, 2, 2.6, 3.13 s
- `preview.webp`: looping preview, played at 1.11x
