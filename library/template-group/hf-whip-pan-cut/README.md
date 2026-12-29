# Whip Pan Cut

![preview](preview.webp)

A full-frame whip pan: scene A whips off laterally with capped directional motion blur while scene B enters in the same direction at matched velocity, on a speed-ramp profile with a decelerating catch. Both scenes ride one strip, so seam velocity is exact by construction. Callers fill the named before/after slot panels; token-styled defaults render when a slot is left empty.

- **Id:** `hf-whip-pan-cut` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 1.2 s
- **From:** HyperFrames registry (HyperFrames registry: whip-pan-cut)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- bridge

## How to fill it

`whip-pan-cut.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="whip-pan-cut.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `direction` | enum: left, right | left | Shared travel direction for the outgoing and incoming scenes. |
| `whip_at` | number | 0.25 | Seconds after mount start when the whip begins. |
| `accent` | enum: green, blue, violet | green | Seam hairline and default after art tint. |
| `exit` | enum: none, fade, up | none | Optional departure of the landed scene. Default none: it rests until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.1, 0.31, 0.53, 0.75, 0.98, 1.15 s
- `preview.webp`: looping preview
