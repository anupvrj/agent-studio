# Slit Scan Reveal

![preview](preview.webp)

The frame's rows sample an authored subject at offset times: a canvas painter draws row slices of one pure position function evaluated at t minus offset(row), smearing arrival through time until the offsets collapse to zero and the mark holds coherent.

- **Id:** `hf-slit-scan-reveal` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: slit-scan-reveal)

## When to use it

Use it for a small move inside a bigger scene.

- reveal

## How to fill it

`slit-scan-reveal.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="slit-scan-reveal.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `axis` | enum: rows, cols | rows | rows smears arrival across horizontal slices; cols across vertical slices. |
| `spread` | number | 0.45 | Maximum sampling offset in seconds across the frame; larger smears further through time. |
| `resolve_at` | number | 2.2 | Seconds from mount start when the offsets start collapsing to zero. Clamped so the collapse and any exit stay inside the clip. |
| `accent` | enum: green, blue, violet | green | Subject ring and orbit color: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the resolved mark holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
