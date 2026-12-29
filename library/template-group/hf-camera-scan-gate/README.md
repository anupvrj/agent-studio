# Camera Scan Gate

![preview](preview.webp)

A camera and QR recognition moment with a viewfinder sweep, bracket lock, confirmation pulse, and verified next beat.

- **Id:** `hf-camera-scan-gate` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: camera-scan-gate)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`camera-scan-gate.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="camera-scan-gate.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `scanColor` | string | var(--brand, #22c55e) | Any CSS color value used by the scan line and recognition glow. |
| `targetLabel` | string | Verified | Confirmation label revealed at recognition lock. Blank hides the line. |
| `sweepSpeed` | number | 1 | Speed multiplier for the scan sweep phase only. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
