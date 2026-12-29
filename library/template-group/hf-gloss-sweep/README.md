# Gloss Sweep

![preview](preview.webp)

A card lands with a restrained slam, catches one diagonal specular gloss, and holds perfectly still.

- **Id:** `hf-gloss-sweep` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 2.5 s
- **From:** HyperFrames registry (HyperFrames registry: gloss-sweep)

## When to use it

Use it for a small move inside a bigger scene.

- celebrate

## How to fill it

`gloss-sweep.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="gloss-sweep.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | Pro | Text displayed on the card. |
| `accent` | enum: green, blue, violet | green | Color treatment for the card. |
| `sweep_angle` | number | 25 | Angle of the specular gloss in degrees. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.2, 0.63, 1.05, 1.5, 1.95, 2.35 s
- `preview.webp`: looping preview
