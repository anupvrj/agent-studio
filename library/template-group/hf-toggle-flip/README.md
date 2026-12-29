# Toggle Flip

![preview](preview.webp)

An oversized UI toggle switch that flips with real physicality: thumb overshoot, track color crossfade, and a soft press-compress before release. The reference prop of the ui-props family.

- **Id:** `hf-toggle-flip` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: toggle-flip)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`toggle-flip.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="toggle-flip.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `direction` | enum: on, off | on | Target end state the flip lands on. |
| `label` | string | Auto-save | Optional caption under the toggle. Blank hides the line. |
| `size` | number | 40 | Toggle width as a percent of the host box width. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
