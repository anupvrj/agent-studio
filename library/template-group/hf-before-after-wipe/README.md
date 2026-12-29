# Before After Wipe

![preview](preview.webp)

Two full-bleed content slots compare before and after states as a persistent divider wipes the after layer over the before layer and rests at a configurable split. Callers fill the named before/after slot panels; token-styled defaults render when a slot is left empty.

- **Id:** `hf-before-after-wipe` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: before-after-wipe)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- compare

## How to fill it

`before-after-wipe.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="before-after-wipe.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `label_a` | string | Before | Chip shown on the base before panel. Blank hides the chip. |
| `label_b` | string | After | Chip shown on the revealed after panel. Blank hides the chip. |
| `rest_split` | number | 50 | Divider resting position after the wipe lands. |
| `wipe_at` | number | 0.25 | Seconds after mount start when the wipe begins. |
| `accent` | enum: green, blue, violet | green | Divider handle and after chip color. |
| `exit` | enum: none, fade, up | none | Outgoing transition. None holds the final comparison frame. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
