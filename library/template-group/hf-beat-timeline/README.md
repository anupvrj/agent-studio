# Beat Timeline

![preview](preview.webp)

A paused master-timeline orchestration spine that pins titled beat rows to evenly spaced named labels. Each row enters on its label, holds with the sequence, then exits with the group.

- **Id:** `hf-beat-timeline` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 5.5 s
- **From:** HyperFrames registry (HyperFrames registry: beat-timeline)

## When to use it

Use it for a small move inside a bigger scene.

- bridge

## How to fill it

`beat-timeline.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="beat-timeline.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `beatCount` | number | 4 | Number of beat rows in the sequence. |
| `interval` | number | 0.6 | Base time between consecutive beat markers. |
| `labels` | string | One,Two,Three,Four | Comma-separated beat titles, one per beat. Extra entries are ignored and missing entries fall back to Beat N. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.44, 1.38, 2.31, 3.3, 4.29, 5.17 s
- `preview.webp`: looping preview, played at 1.83x
