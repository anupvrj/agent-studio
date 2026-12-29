# Oversized Cursor

![preview](preview.webp)

The look-here pointer for a video: the macOS arrow at 3.5x its normal size lands its tip on one control, clicks it on, settles just below it so the result stays in view, then exits off-screen

- **Id:** `hf-oversized-cursor` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 2.6 s
- **From:** HyperFrames registry (HyperFrames registry: oversized-cursor)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`oversized-cursor.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="oversized-cursor.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `cursor_variant` | enum: light, dark | light | Cursor fill |
| `target_x` | number | 55 | Target X |
| `target_y` | number | 55 | Target Y |
| `click_label` | string | Generate | Click label |
| `exit` | enum: none, fade, up | none | Optional whole-stage departure. Default none: the ignited target stays until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.21, 0.67, 1.12, 1.6, 2.08, 2.51 s
- `preview.webp`: looping preview
