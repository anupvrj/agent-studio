# UI Focus Zoom

![preview](preview.webp)

A full app surface establishes with one settle, then the camera zooms and pans to an anchored region on its cue and holds the zoomed state, with an optional soft focus halo at the anchor. The surface is a slot with a token-styled skeleton default.

- **Id:** `hf-ui-focus-zoom` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: ui-focus-zoom)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`ui-focus-zoom.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="ui-focus-zoom.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `anchor_x` | number | 64 | Focus anchor, percent from the left edge of the surface. |
| `anchor_y` | number | 36 | Focus anchor, percent from the top edge of the surface. |
| `zoom` | number | 1.6 | Camera scale at the focused state. |
| `zoom_at` | number | 1.4 | Seconds from mount start when the camera departs for the anchor. Clamped inside the hold. |
| `halo` | enum: show, hide | show | Soft accent bloom at the anchor as the camera arrives. |
| `accent` | enum: green, blue, violet | green | Token the halo and skeleton accent elements ride. |
| `exit` | enum: none, fade, up | none | Optional departure. None holds the final frame. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
