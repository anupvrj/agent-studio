# Zoom Follow Cursor

![preview](preview.webp)

Screen-recording auto-zoom: the camera pushes in toward each upcoming click, trails the cursor on a smooth spring, marks every click with a press and a ring, then eases back out to the full screen as the cursor leaves.

- **Id:** `hf-cursor-zoom-follow` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 5.8 s
- **From:** HyperFrames registry (HyperFrames registry: cursor-zoom-follow)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`cursor-zoom-follow.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="cursor-zoom-follow.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `image` | image |  | Your own screen capture. Leave empty for the built-in dashboard. |
| `zoom` | number | 1.8 | Zoom |
| `click1_x` | number | 68.5 | Click 1 X |
| `click1_y` | number | 7.5 | Click 1 Y |
| `click2_x` | number | 50 | Click 2 X |
| `click2_y` | number | 48.5 | Click 2 Y |
| `click3_x` | number | 90.5 | Click 3 X |
| `click3_y` | number | 7.5 | Click 3 Y |
| `accent` | color | #0a84ff | Ripple |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.47, 1.46, 2.45, 3.5, 4.55, 5.48 s
- `preview.webp`: looping preview, played at 1.94x
