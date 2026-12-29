# Swipe Rail

![preview](preview.webp)

A contact circle leads a horizontal card rail through a fast drag, momentum carry, and settled snap to the next card.

- **Id:** `hf-swipe-rail` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: swipe-rail)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- demonstrate

## How to fill it

`swipe-rail.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="swipe-rail.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `card_count` | number | 4 | Number of cards rendered in the rail. |
| `accent` | enum: green, blue, violet | green | Active color used by the focused card and contact circle. |
| `card_label_prefix` | string | Feature | Text placed before each card number. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
