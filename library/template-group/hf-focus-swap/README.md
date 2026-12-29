# Focus Swap

![preview](preview.webp)

Moves attention between two side-by-side cards as one recedes with scale, blur, and dimming while the other advances to full focus.

- **Id:** `hf-focus-swap` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 1.5 s
- **From:** HyperFrames registry (HyperFrames registry: focus-swap)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`focus-swap.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="focus-swap.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `focus` | enum: a, b | b | Card that ends sharp, full-size, and fully opaque. |
| `blurPx` | number | 6 | Blur applied to the card outside the viewer focus. |
| `dim` | number | 0.5 | Opacity of the card outside the viewer focus. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.12, 0.38, 0.63, 0.9, 1.17, 1.4 s
- `preview.webp`: looping preview
