# ASCII Trail Reveal

![preview](preview.webp)

An authored S-curve sweeps through a deterministic ASCII grid, flipping cells away to reveal a labeled panel.

- **Id:** `hf-ascii-trail-reveal` · **Category:** reveal · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: ascii-trail-reveal)

## When to use it

Use it for bringing one element in.

- reveal

## How to fill it

`ascii-trail-reveal.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="ascii-trail-reveal.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` | string | The reveal | Text shown on the revealed panel. |
| `accent` | enum: green, blue, violet | green | Color used by the trail and revealed panel. |
| `trail_width` | enum: narrow, wide | narrow | Width of the cell reveal tail around the authored path. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
