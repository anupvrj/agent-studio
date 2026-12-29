# Focus Rack

![preview](preview.webp)

Focus shifts once between two cards at different apparent depths through synchronized blur, dimming, scale, and parallax.

- **Id:** `hf-focus-rack` · **Category:** camera · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: focus-rack)

## When to use it

Use it for moving through a still image or a scene.

- emphasize

## How to fill it

`focus-rack.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="focus-rack.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `label_a` | string | Draft | Label on the card that begins in focus. |
| `label_b` | string | Published | Label on the card that receives focus. |
| `accent` | enum: green, blue, violet | blue | Highlight color shared by both cards. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
