# Annotate Cursor

![preview](preview.webp)

A marker pen glides onto the frame and hand-draws a loose loop, an underline, or an arrow around a region, the ink laid exactly under its nib, then lifts and leaves.

- **Id:** `hf-cursor-annotate` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 3.3 s
- **From:** HyperFrames registry (HyperFrames registry: cursor-annotate)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`cursor-annotate.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="cursor-annotate.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `shape` | enum: circle, underline, arrow | circle | Mark |
| `color` | color | #f43f5e | Ink |
| `target_x` | number | 40 | Region left |
| `target_y` | number | 38 | Region top |
| `target_w` | number | 20 | Region width |
| `target_h` | number | 16 | Region height |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.27, 0.83, 1.4, 2, 2.6, 3.13 s
- `preview.webp`: looping preview, played at 1.11x
