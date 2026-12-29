# Marker Highlight

![preview](preview.webp)

Display text settles in, then one hand-drawn marker stroke (highlight, circle, underline, or scribble) draws over the emphasized word on cue.

- **Id:** `hf-marker-highlight` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: marker-highlight)

## When to use it

Use it for one short line said big.

- emphasize

## How to fill it

`marker-highlight.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="marker-highlight.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | Ship it with confidence | Full line of display text. |
| `emphasis_word` | string | confidence | First case-insensitive substring match in text receives the marker. Empty or unmatched draws no marker. |
| `style` | enum: highlight, circle, underline, scribble | highlight | Shape of the hand-drawn marker stroke. |
| `draw_at` | number | 0.9 | Second (from mount start) the marker starts drawing. Clamped so the stroke completes before any exit. |
| `accent` | enum: green, blue, violet | green | Marker ink color from the contract token map. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the lockup holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
