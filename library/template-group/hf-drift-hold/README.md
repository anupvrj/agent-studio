# Drift Hold

![preview](preview.webp)

A centered content card stays subtly alive through loop-exact rotation, scale breathing, and a slow light sweep.

- **Id:** `hf-drift-hold` · **Category:** camera · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: drift-hold)

## When to use it

Use it for moving through a still image or a scene.

- orient

## How to fill it

`drift-hold.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="drift-hold.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | Always alive | Text displayed in the default centered card. |
| `intensity` | enum: whisper, standard | standard | Amplitude of the ambient rotation, breathing, and light sweep. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
