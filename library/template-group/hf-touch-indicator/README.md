# Touch Indicator

![preview](preview.webp)

A translucent contact-circle gesture actor for mobile UI scenes: it touches the glass on the frame the host target responds, then lifts. Tap or swipe, picked by variable.

- **Id:** `hf-touch-indicator` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 1.5 s
- **From:** HyperFrames registry (HyperFrames registry: touch-indicator)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`touch-indicator.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="touch-indicator.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `gesture` | enum: tap, swipe | tap | Gesture |
| `polarity` | enum: light, dark | light | Polarity |
| `targetX` | number | 50 | Target X |
| `targetY` | number | 55 | Target Y |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.12, 0.38, 0.63, 0.9, 1.17, 1.4 s
- `preview.webp`: looping preview
