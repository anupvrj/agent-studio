# Vector Editor Rig

![preview](preview.webp)

A dark design-tool app chrome with a live vector pen path, sequential anchor points, bezier handles, a selection frame, and theme-driven blue accents.

- **Id:** `hf-vector-editor-rig` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: vector-editor-rig)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`vector-editor-rig.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="vector-editor-rig.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `tool` | enum: pen, shape, type | pen | Tool highlighted in the editor toolbar. |
| `pathLabel` | string | Logo | Name shown for the active vector path. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
