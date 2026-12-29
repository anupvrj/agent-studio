# Gesture Tap

![preview](preview.webp)

A contact circle taps a mobile pill button, releases it into a new labeled accent state, and lifts away.

- **Id:** `hf-gesture-tap` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 3 s
- **From:** HyperFrames registry (HyperFrames registry: gesture-tap)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`gesture-tap.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="gesture-tap.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `tap_label` | string | Follow | Button label shown before the tap response. |
| `response_label` | string | Following | Button label shown when the tap releases. |
| `accent` | enum: green, blue, violet | green | Color used for the completed button state and response pulse. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.24, 0.75, 1.26, 1.8, 2.34, 2.82 s
- `preview.webp`: looping preview
