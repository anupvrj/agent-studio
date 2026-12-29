# Chart Story

![preview](preview.webp)

One chart builds from data in reading order and lands the exact supplied values: staggered bars, a left-to-right line with area fill, a sweeping donut, or filling progress bars, with an accented value callout on the emphasized datum.

- **Id:** `hf-chart-story` · **Category:** chart · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: chart-story)

## When to use it

Use it for a comparison or change in numbers.

- prove

## How to fill it

`chart-story.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="chart-story.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `type` | enum: bars, line, donut, progress | bars | Chart form the data builds into. |
| `data` | string | 12, 28, 45, 64 | Comma-separated numbers; the chart lands exactly on these values. |
| `labels` | string | Q1, Q2, Q3, Q4 | Comma-separated labels, one per datum. |
| `emphasize` | number | 3 | Index of the datum that takes the accent and the value callout. Clamped to the data range. |
| `unit` | string | % | Suffix appended to every displayed value. |
| `accent` | enum: green, blue, violet | green | Contract color used by the emphasized datum and its callout. |
| `exit` | enum: none, fade, up | none | Optional departure. Proof stats end on the still hold, so the default is none. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
