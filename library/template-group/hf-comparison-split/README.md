# Comparison Split

![preview](preview.webp)

Two full-bleed panels compare before and after states as a persistent divider wipes the vivid after layer over the muted before layer and rests at a configurable split.

- **Id:** `hf-comparison-split` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: comparison-split)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- compare

## How to fill it

`comparison-split.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="comparison-split.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `split` | number | 50 | Target resting position of the comparison divider. |
| `orientation` | enum: horizontal, vertical | horizontal | Axis and direction used by the comparison wipe. |
| `labelA` | string | Before | Caption shown on the base before panel. |
| `labelB` | string | After | Caption shown on the revealed after panel. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
