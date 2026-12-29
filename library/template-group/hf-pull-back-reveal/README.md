# Pull Back Reveal

![preview](preview.webp)

A tight stat detail holds, then one decelerating camera pull-back reveals the headline and supporting cards that recontextualize it.

- **Id:** `hf-pull-back-reveal` · **Category:** camera · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: pull-back-reveal)

## When to use it

Use it for moving through a still image or a scene.

- reveal

## How to fill it

`pull-back-reveal.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="pull-back-reveal.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `detail_text` | string | +312% | Stat shown in the detail chip at the center of the reveal. |
| `headline` | string | Growth compounds | Headline revealed around the focused detail. |
| `accent` | enum: green, blue, violet | green | Highlight color used across the composed scene. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
