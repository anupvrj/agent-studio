# Ink Bleed Reveal

![preview](preview.webp)

Liquid ink blooms through paper under a gooey blur-plus-threshold filter, merges, then contracts as a crisp slotted mark resolves beneath it, with static seeded paper grain riding the result.

- **Id:** `hf-ink-bleed-reveal` · **Category:** background · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: ink-bleed-reveal)

## When to use it

Use it for the layer behind your own text or footage.

- reveal

## How to fill it

`ink-bleed-reveal.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="ink-bleed-reveal.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `blobs` | number | 5 | How many ink blobs bleed and merge (4 to 6). |
| `accent` | enum: green, blue, violet | green | Ink tint: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the revealed mark holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
