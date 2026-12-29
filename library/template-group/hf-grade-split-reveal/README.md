# Grade Split Reveal

![preview](preview.webp)

The same picture twice, one flat and one finished, with a hard edge sweeping between them. It stops in the middle long enough to compare, then commits and the graded look takes the frame. Both looks are real HyperFrames color grading run through the WebGL shader, so the preview and the render match.

- **Id:** `hf-grade-split-reveal` · **Category:** reveal · **Shape:** 16:9 (1920x1080) · **Length:** 6 s
- **From:** HyperFrames registry (HyperFrames registry: grade-split-reveal)

## When to use it

Use it for bringing one element in.

## How to fill it

`grade-split-reveal.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="grade-split-reveal.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `look` | enum: warm-cinematic, cool-teal, bleach-bypass | warm-cinematic | Grade carried by the upper copy, and the label printed over it. All three are real grading blocks handed to the shader, not CSS filters. |
| `split` | number | 62 | How far across the plate the edge stops to hold the comparison, before it commits and takes the rest. |
| `edge` | enum: hairline, bold, hidden | hairline | The divider line riding the wipe. Hidden drops it entirely so the grade arrives with no seam. |
| `labels` | enum: on, off | on | Show or hide the two captions naming each half of the plate. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
