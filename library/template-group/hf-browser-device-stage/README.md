# Browser Device Stage

![preview](preview.webp)

A generic app surface in token-native device chrome (browser, window, or phone). The screen is a slot for caller img/video/HTML with a token-styled skeleton default; one settle entrance, a readable hold, and an optional screen swap.

- **Id:** `hf-browser-device-stage` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: browser-device-stage)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`browser-device-stage.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="browser-device-stage.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `chrome` | enum: browser, window, phone | browser | Device frame drawn around the screen slot. |
| `title` | string | app.example.com | Address pill text (browser) or title bar text (window). |
| `swap_at` | number | 0 | Seconds from mount start to swap to the second screen. 0 disables the swap. |
| `accent` | enum: green, blue, violet | green | Token the skeleton accent elements ride. |
| `exit` | enum: none, fade, up | none | Optional departure. None holds the final frame. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
