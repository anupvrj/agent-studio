# Vox Annotate

![preview](preview.webp)

The Vox-style annotate gesture: a keyword in a held sentence gets a hand-drawn marker while a thin connector draws up to a mono callout label, all as one choreographed beat on the cue.

- **Id:** `hf-vox-annotate` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: vox-annotate)

## When to use it

Use it for one short line said big.

- emphasize

## How to fill it

`vox-annotate.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="vox-annotate.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | Ship the story, not the spec | Full line of display text. |
| `keyword` | string | story | First case-insensitive substring match in text receives the marker and annotation. Empty or unmatched draws nothing. |
| `note` | string | the annotate beat | Mono callout label at the end of the connector. Empty draws the marker only. |
| `style` | enum: highlight, circle, underline, scribble | highlight | Shape of the hand-drawn marker stroke. |
| `draw_at` | number | 0.9 | Second (from mount start) the annotate gesture starts. Clamped so the gesture completes before any exit. |
| `accent` | enum: green, blue, violet | green | Annotation ink color from the contract token map. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the lockup holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
