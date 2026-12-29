# Paper Collage Reveal

![preview](preview.webp)

A scrapbook patchwork of torn paper scraps, each with its own texture and tilt, flutters away in a staggered scatter to reveal the content underneath.

- **Id:** `hf-paper-collage-reveal` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 2.6 s
- **From:** HyperFrames registry (HyperFrames registry: paper-collage-reveal)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`paper-collage-reveal.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="paper-collage-reveal.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `panels` | number | 6 | How many torn paper scraps cover the frame. |
| `tone` | enum: cream, kraft, mixed | mixed | Color per scrap. Mixed seeds a different tone per scrap for a real scrapbook mix. |
| `spread` | enum: outward, scatter | outward | Outward sends each scrap away from the frame center. Scatter sends every scrap the same general direction with seeded variance. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.21, 0.67, 1.12, 1.6, 2.08, 2.51 s
- `preview.webp`: looping preview
