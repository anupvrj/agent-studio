# Iris Reveal

![preview](preview.webp)

A circle clip-path opens from an authored origin revealing state B over state A in one confident pass, then holds on B. Classic register dims and desaturates the before state so the after state lands in full color; a thin accent rim rides the iris edge. Callers fill the named before/after slot panels; token-styled defaults render when a slot is left empty.

- **Id:** `hf-iris-reveal` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: iris-reveal)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- bridge
- reveal

## How to fill it

`iris-reveal.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="iris-reveal.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `iris_x` | number | 50 | Horizontal iris origin as a percent of the frame width. |
| `iris_y` | number | 50 | Vertical iris origin as a percent of the frame height. |
| `open_at` | number | 0.35 | Seconds after mount start when the iris begins opening. |
| `register` | enum: color, plain | color | Color dims and desaturates the before state so the after state lands in full color. Plain leaves both untouched. |
| `accent` | enum: green, blue, violet | green | Iris rim ring and default after art tint. |
| `exit` | enum: none, fade, up | none | Outgoing transition. None holds the final revealed frame. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
