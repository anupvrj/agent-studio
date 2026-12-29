# Logo Sting

![preview](preview.webp)

A wordmark slams into its final scale, fires one accent ring and one white impact frame, then holds completely still.

- **Id:** `hf-logo-sting` · **Category:** logo-outro · **Shape:** 16:9 (1920x1080) · **Length:** 2.2 s
- **From:** HyperFrames registry (HyperFrames registry: logo-sting)

## When to use it

Use it for the brand at the end or a tool being introduced.

- reveal

## How to fill it

`logo-sting.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="logo-sting.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `wordmark` | string | HYPERFRAMES | Brand name displayed in the final lockup. |
| `accent` | enum: green, blue, violet | green | Color of the single impact ring. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.18, 0.56, 0.94, 1.35, 1.76, 2.11 s
- `preview.webp`: looping preview
