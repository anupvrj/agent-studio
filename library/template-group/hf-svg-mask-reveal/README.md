# SVG Mask Reveal

![preview](preview.webp)

A soft token-colored sweep reveals media only through an editable SVG wordmark mask.

- **Id:** `hf-svg-mask-reveal` · **Category:** effect · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: svg-mask-reveal)

## When to use it

Use it for a texture or look on top of another scene.

- exhibit

## How to fill it

`svg-mask-reveal.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="svg-mask-reveal.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | REVEAL | Text used as the SVG mask window. |
| `revealProgress` | number | 100 | Final revealed width of the wordmark. |
| `featherPx` | number | 24 | Softness of the traveling reveal edge. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
