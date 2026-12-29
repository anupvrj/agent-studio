# Line Swap

![preview](preview.webp)

A masked full-line beat replacement: line A holds center then exits up through an overflow-hidden mask as line B enters bottom-up on the same beat, with an optional accent underline drawing beneath one word of line B.

- **Id:** `hf-line-swap` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: line-swap)

## When to use it

Use it for one short line said big.

- emphasize

## How to fill it

`line-swap.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="line-swap.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `line_a` | string | Everyone promised you AI. | First line; holds center inside the mask, then exits up on the swap beat. |
| `line_b` | string | Almost nobody promised you control. | Replacement line; enters bottom-up on the swap beat and holds. |
| `swap_at` | number | 1.5 | Second (from mount start) of the beat replacement. Clamped so the swap and underline complete before any exit. |
| `underline_word` | string | control | First case-insensitive substring match in line B gets the accent underline after landing. Empty disables it. |
| `accent` | enum: green, blue, violet | green | Underline color from the contract token map. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the landed line holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
