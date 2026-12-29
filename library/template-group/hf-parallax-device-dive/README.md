# Parallax Device Dive

![preview](preview.webp)

A canonical phone rises into view before the camera pushes through its screen and layered app UI expands to fill the frame.

- **Id:** `hf-parallax-device-dive` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: parallax-device-dive)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- transition

## How to fill it

`parallax-device-dive.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="parallax-device-dive.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `accent` | enum: green, blue, violet | blue | Highlight color used throughout the app UI. |
| `app_title` | string | Dashboard | Title displayed in the app header. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
