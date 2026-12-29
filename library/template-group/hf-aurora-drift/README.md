# Aurora Drift

![preview](preview.webp)

Three soft accent-derived aurora fields drift in an exact ambient loop over a deep base and faint vignette.

- **Id:** `hf-aurora-drift` · **Category:** background · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: aurora-drift)

## When to use it

Use it for the layer behind your own text or footage.

- orient

## How to fill it

`aurora-drift.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="aurora-drift.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `accent` | enum: green, blue, violet | green | Accent token family used to derive the aurora hues. |
| `mood` | enum: deep, bright | deep | Base luminance and aurora field strength. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
