# ASCII Render Pass

![preview](preview.webp)

A slotted scene renders as live ASCII: a canvas samples the source's luminance grid (rasterized once at mount) and draws glyphs from a density ramp charset; resolution steps coarse to fine as the piece resolves, then holds legible-fine.

- **Id:** `hf-ascii-render-pass` · **Category:** background · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: ascii-render-pass)

## When to use it

Use it for the layer behind your own text or footage.

- reveal

## How to fill it

`ascii-render-pass.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="ascii-render-pass.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `charset` | string | .:-=+*#%@ | Density ramp, dark to light. A leading space keeps dark cells empty. |
| `grid` | enum: coarse, med, fine | med | Final cell pitch the resolve lands on. |
| `resolve_at` | number | 1.4 | Seconds from mount start when the coarse-to-fine resolve begins. |
| `accent` | enum: green, blue, violet | green | Glyph ink: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the fine render holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
