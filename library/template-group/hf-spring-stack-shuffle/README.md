# Spring Stack Shuffle

![preview](preview.webp)

A stack of 3 to 5 slotted cards reshuffles on cues: the back card throws over the top and lands at the front with real mass, the rest compress and resettle; cues that land mid-flight redirect the moving cards with velocity preserved.

- **Id:** `hf-spring-stack-shuffle` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: spring-stack-shuffle)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`spring-stack-shuffle.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="spring-stack-shuffle.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `cards` | number | 4 | Number of cards in the stack, 3 to 5. |
| `cues` | string | 0.9, 1.7, 1.95 | Comma-separated seconds from mount start; each cue throws the back card to the front. Cues inside a running throw redirect it mid-flight, velocity preserved.… |
| `accent` | enum: green, blue, violet | green | Active-card ring color from the contract token map. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the settled stack holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
