# Velocity Throw Snap

![preview](preview.webp)

A five-shot rail whips past on a fast decaying curve, then overshoots and snaps the selected hero shot exactly to center.

- **Id:** `hf-velocity-throw-snap` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: velocity-throw-snap)

## When to use it

Use it for a small move inside a bigger scene.

- exhibit

## How to fill it

`velocity-throw-snap.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="velocity-throw-snap.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `hero_index` | number | 2 | Zero-based index of the shot centered at the settle. |
| `accent` | enum: green, blue, violet | green | Highlight color used by the hero shot. |
| `card_label_prefix` | string | Shot | Text placed before each shot number. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
