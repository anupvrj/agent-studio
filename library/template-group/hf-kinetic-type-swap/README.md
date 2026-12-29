# Kinetic Type Swap

![preview](preview.webp)

A held sentence keeps its fixed text in place while one widest-word masked slot rolls through alternatives and settles on the final option.

- **Id:** `hf-kinetic-type-swap` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: kinetic-type-swap)

## When to use it

Use it for one short line said big.

- reveal

## How to fill it

`kinetic-type-swap.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="kinetic-type-swap.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `prefix` | string | Ship | Fixed sentence text before the rolling word slot. |
| `options` | string | faster,smarter,together | Comma-separated words shown in the rolling slot. |
| `suffix` | string |  | Fixed sentence text after the rolling word slot. |
| `cues` | string |  | Comma-separated seconds (from mount start) for each word swap. Empty keeps the authored even spread. |
| `accent` | enum: green, blue, violet | green | Color used by the rolling word slot. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the sentence holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
