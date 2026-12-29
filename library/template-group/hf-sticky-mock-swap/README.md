# Sticky Mock Swap

![preview](preview.webp)

A pinned product mock cross-fades through accent-tinted feature states while matching captions rise, hold, and exit beside it.

- **Id:** `hf-sticky-mock-swap` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 6 s
- **From:** HyperFrames registry (HyperFrames registry: sticky-mock-swap)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`sticky-mock-swap.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="sticky-mock-swap.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `captions` | string | Instant previews,Zero config,Ship on Friday | Comma-separated feature captions shown beside the pinned mock. |
| `accent` | enum: green, blue, violet | violet | Accent tint used across the mock states. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
