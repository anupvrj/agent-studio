# Per Word Rise

![preview](preview.webp)

Words or characters rise into place in a controlled blur-to-sharp cascade, settle softly on landing, and hold still until the cut (optional fade or up exit).

- **Id:** `hf-per-word-rise` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: per-word-rise)

## When to use it

Use it for one short line said big.

- reveal

## How to fill it

`per-word-rise.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="per-word-rise.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | WORDS IN MOTION | Text whose words or characters rise into place. |
| `split` | enum: word, char | word | Animate the text as words or individual characters. |
| `cues` | string |  | Comma-separated seconds (from mount start) for each unit landing. Empty keeps the authored cascade rhythm. |
| `accent` | enum: green, blue, violet | green | Contract accent token used for the text color. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the line holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
