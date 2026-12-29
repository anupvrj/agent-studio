# Zoom Through Transition

![preview](preview.webp)

A transition that zooms through a focal card into the next scene.

- **Id:** `hf-zoom-through-transition` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: zoom-through-transition)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`zoom-through-transition.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="zoom-through-transition.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `from-label` | string | Before | Caption on the outgoing scene, the one on screen when the transition starts. |
| `to-label` | string | Zoom Through Transition | Caption on the incoming scene, the one the timeline wipes into frame. |
| `depth` | enum: close, standard, far | standard | Multiplies how far both scenes travel and how hard the outgoing one blurs, so the push covers a shorter or longer run in the same time. |
| `accent` | enum: blue, green, violet | blue | Theme token for the ring marking the incoming scene. Blue rides --accent, green --brand, violet --accent-2; each falls back to a neutral hairline. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
