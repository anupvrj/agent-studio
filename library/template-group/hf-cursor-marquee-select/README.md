# Marquee Select Cursor

![preview](preview.webp)

A cursor drags a selection rectangle across a photo grid; each tile rings and pops a check the frame the rectangle touches it, while a pill counts the selection up.

- **Id:** `hf-cursor-marquee-select` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 3.4 s
- **From:** HyperFrames registry (HyperFrames registry: cursor-marquee-select)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`cursor-marquee-select.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="cursor-marquee-select.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `accent` | color | #0a84ff | Accent |
| `start_x` | number | 20.5 | Drag start X |
| `start_y` | number | 25.5 | Drag start Y |
| `end_x` | number | 57 | Drag end X |
| `end_y` | number | 52 | Drag end Y |
| `pill_label` | string | selected | Pill label |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.27, 0.85, 1.44, 2.05, 2.67, 3.21 s
- `preview.webp`: looping preview, played at 1.14x
