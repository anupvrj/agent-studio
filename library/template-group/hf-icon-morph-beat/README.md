# Icon Morph Beat

![preview](preview.webp)

An icon morphs between authored state silhouettes, shifts to an accent color, and marks completion with one restrained pulse.

- **Id:** `hf-icon-morph-beat` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 2.5 s
- **From:** HyperFrames registry (HyperFrames registry: icon-morph-beat)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`icon-morph-beat.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="icon-morph-beat.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `pair` | enum: mic-check, play-check, lock-unlock | mic-check | Before and after icon states used by the morph. |
| `accent` | enum: green, blue, violet | green | Color applied as the morph completes. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.2, 0.63, 1.05, 1.5, 1.95, 2.35 s
- `preview.webp`: looping preview
