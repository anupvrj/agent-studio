# Bar Chart Race

![preview](preview.webp)

Ranked bars grow and overtake each other as a time series advances, with the axis rescaling as values climb and the accent handing over to whoever leads

- **Id:** `hf-bar-chart-race` · **Category:** chart · **Shape:** 16:9 (1920x1080) · **Length:** 12 s
- **From:** HyperFrames registry (HyperFrames registry: bar-chart-race)

## When to use it

Use it for a comparison or change in numbers.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | string | Streaming Subscribers by Service | Title |
| `subtitle` | string | Ranked by reported subscribers | Subtitle |
| `periods` | string | 2019, 2020, 2021, 2022, 2023, 2024 | Period labels (comma separated) |
| `series` | string | Northwind: 42, 58, 71, 96, 118, 131 Cobalt: 30, 46, 68,… | Series (one per line: Name: v1, v2, ...) |
| `barCount` | number | 6 | Bars shown |
| `periodDuration` | number | 2 | Seconds per period |
| `valuePrefix` | string | $ | Value prefix |
| `valueSuffix` | string | M | Value suffix |
| `valueDecimals` | number | 0 | Value decimals |
| `accent` | color | #c8452d | Leader accent |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.96, 3, 5.04, 7.2, 9.36, 11.28 s
- `preview.webp`: looping preview, played at 2x
