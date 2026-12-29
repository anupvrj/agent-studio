# Type Match Cut

![preview](preview.webp)

A headline splits vertically around an incoming panel, which grows from the negative space and takes the frame as the words exit through opposite edges.

- **Id:** `hf-type-match-cut` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: type-match-cut)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- bridge

## How to fill it

`type-match-cut.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="type-match-cut.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | Meet the new editor | Text split around the incoming panel. |
| `accent` | enum: green, blue, violet | green | Accent color used by the incoming editor scene. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
