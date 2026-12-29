# Shutter Slam

![preview](preview.webp)

One word thrown through six single-property beats under integrated shutter blur — two translate slams, a scale punch, then a full turn about each axis — on the measured easing of the After Effects export the shutter model was fitted to

- **Id:** `hf-shutter-slam` · **Category:** camera · **Shape:** 16:9 (1920x1080) · **Length:** 6 s
- **From:** HyperFrames registry (HyperFrames registry: shutter-slam)

## When to use it

Use it for moving through a still image or a scene.

## How to fill it

`shutter-slam.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="shutter-slam.html"` and set values in `data-variable-values`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
