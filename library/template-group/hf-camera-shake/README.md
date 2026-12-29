# Camera Shake

![preview](preview.webp)

Procedural handheld, telephoto and rig camera shake for any wrapper: nine measured profiles with per-lens projection, closed-form and seek-safe

- **Id:** `hf-camera-shake` · **Category:** camera · **Shape:** 16:9 (1920x1080) · **Length:** 6 s
- **From:** HyperFrames registry (HyperFrames registry: camera-shake)

## When to use it

Use it for moving through a still image or a scene.

## How to fill it

`camera-shake.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="camera-shake.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `shakeProfile` | enum: handheld-normal-mild, handheld-normal-strong, handheld-normal-extreme, handheld-wideangle-mild, handheld-wideangle-strong, handheld-tele-mild, handheld-tele-strong, rig-6d-shake, rig-6d-wobble | handheld-normal-mild | Shake profile |
| `shakeIntensity` | number | 1 | Intensity multiplier |
| `shakeFrequency` | number | 1 | Frequency multiplier |
| `shakeRotation` | boolean | true | Include rotation (roll + tilt/pan) |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
