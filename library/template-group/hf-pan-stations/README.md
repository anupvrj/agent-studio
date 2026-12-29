# Pan Stations

![preview](preview.webp)

A lateral camera move across a continuous row of labeled feature stations, with a steady dwell at each stop before the next pan.

- **Id:** `hf-pan-stations` · **Category:** chart · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: pan-stations)

## When to use it

Use it for a comparison or change in numbers.

- exhibit
- agitate

## How to fill it

`pan-stations.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="pan-stations.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `stationCount` | number | 4 | Number of feature stations in the row. |
| `labels` | string | Capture,Edit,Render,Share | Comma-separated labels shown on the station cards. |
| `dwell` | number | 0.6 | Seconds the camera holds at each station before panning. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
