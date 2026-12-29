# Variable Font Flex

![preview](preview.webp)

A word lands while its variable-font weight and width axes flex from hairline-condensed to black-wide with per-character stagger; font-size eases inversely so the letterforms gain mass while the box holds.

- **Id:** `hf-variable-font-flex` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: variable-font-flex)

## When to use it

Use it for a small move inside a bigger scene.

- emphasize

## How to fill it

`variable-font-flex.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="variable-font-flex.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | FLEX | The word whose variable-font axes flex. |
| `axis` | enum: weight, width, both | both | Which variable-font axes animate: weight, width, or both. |
| `stagger` | number | 0.06 | Seconds between per-character flex starts, clamped 0 to 0.25. |
| `accent` | enum: green, blue, violet | green | Word color: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the carved word holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
