# Scan Band

![preview](preview.webp)

A diagonal distortion band sweeps once across a clean wordmark, revealing clipped red and cyan offsets only inside the moving band.

- **Id:** `hf-scan-band` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: scan-band)

## When to use it

Use it for one short line said big.

- reveal

## How to fill it

`scan-band.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="scan-band.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `wordmark` | string | HYPERFRAMES | Text displayed by the scan effect. |
| `band_angle` | number | 12 | Diagonal angle of the distortion band in degrees. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
