# Notes Typing

![preview](preview.webp)

The notes-app confession as a mountable scene: a bold title, then body lines typed character by character on the measured human keystroke rhythm, the caret riding every landed character and jumping down at each paragraph. For a bare prompt line use typed-prompt; for an even mechanical reveal use typewriter

- **Id:** `hf-notes-typing` · **Category:** mock-ui · **Shape:** 16:9 (1920x1080) · **Length:** 10 s
- **From:** HyperFrames registry (HyperFrames registry: notes-typing)

## When to use it

Use it for a chat, message or notification re-enacted.

## How to fill it

`notes-typing.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="notes-typing.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | string | Things nobody told me\|about video. | Bold note title. A \| breaks the line. |
| `lines` | string | my videos sucked\|my tools cost $$$\|and re-edits never end. | Pipe-separated body lines, typed one after another. |
| `speed` | number | 1 | Typing speed multiplier. 1 is the measured human rhythm. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.8, 2.5, 4.2, 6, 7.8, 9.4 s
- `preview.webp`: looping preview, played at 2x
