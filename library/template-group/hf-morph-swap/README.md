# Morph Swap

![preview](preview.webp)

Two slotted siblings stacked at one shared center: A holds, then condenses or reshapes into B on a shared 50% 50% transform origin. Condense shrink-fades A exactly as B scales up; reshape morphs the silhouette on scaleX/scaleY, never width or height tweens. Token card defaults render when a slot is left empty.

- **Id:** `hf-morph-swap` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: morph-swap)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- bridge

## How to fill it

`morph-swap.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="morph-swap.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `swap_at` | number | 1.4 | Seconds after mount start when the morph begins. |
| `register` | enum: condense, reshape | condense | Morph mechanic: condense shrink-fades A into B at center; reshape morphs the silhouette on scaleX/scaleY. |
| `accent` | enum: green, blue, violet | green | Incoming card accent color. |
| `exit` | enum: none, fade, up | none | Outgoing transition. None holds the final frame. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
