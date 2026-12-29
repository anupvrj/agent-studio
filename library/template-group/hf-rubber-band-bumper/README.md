# Rubber Band Bumper

![preview](preview.webp)

An outgoing panel pulls against increasing resistance, holds at tension, then snaps past an edge with overshoot as the incoming panel settles behind it.

- **Id:** `hf-rubber-band-bumper` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 2.5 s
- **From:** HyperFrames registry (HyperFrames registry: rubber-band-bumper)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- bridge

## How to fill it

`rubber-band-bumper.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="rubber-band-bumper.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `direction` | enum: up, left | up | Edge the outgoing panel releases through. |
| `accent` | enum: green, blue, violet | green | Color applied to the tension bands and incoming panel. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.2, 0.63, 1.05, 1.5, 1.95, 2.35 s
- `preview.webp`: looping preview
