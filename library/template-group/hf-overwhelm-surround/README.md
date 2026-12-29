# Overwhelm Surround

![preview](preview.webp)

Tasks, tabs, pings, and notification bubbles accelerate inward around a calm central subject, turning overload into visible spatial pressure.

- **Id:** `hf-overwhelm-surround` · **Category:** effect · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: overwhelm-surround)

## When to use it

Use it for a texture or look on top of another scene.

- agitate

## How to fill it

`overwhelm-surround.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="overwhelm-surround.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `count` | number | 16 | Number of tasks and notifications crowding the center. |
| `centerLabel` | string | You | Text inside the calm central subject. Blank hides the text. |
| `intensity` | number | 1 | How tightly and quickly the chips crowd the center. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
