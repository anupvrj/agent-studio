# Match Cut

![preview](preview.webp)

A circle accelerates into a hard single-frame scene swap, matches the incoming circle exactly, and continues into a smaller resting pose.

- **Id:** `hf-match-cut` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: match-cut)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- connect

## How to fill it

`match-cut.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="match-cut.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `accent` | enum: green, blue, violet | green | Color shared by the matched circles. |
| `label_a` | string | Start | Text inside the outgoing button. |
| `label_b` | string | Done | Result text revealed after the cut. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
