# Stop Motion Cadence

![preview](preview.webp)

The stepped-time law as a demo primitive: one driver quantizes timeline time to floor(t * fps) / fps and feeds ALL motion; four token paper-cut shapes throw-and-land with squash on hits, 2-frame boil jitter seeded per step, and sparkle accents living exactly 2 to 3 frames.

- **Id:** `hf-stop-motion-cadence` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: stop-motion-cadence)

## When to use it

Use it for a small move inside a bigger scene.

- demonstrate

## How to fill it

`stop-motion-cadence.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="stop-motion-cadence.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `fps` | enum: 8, 10, 12 | 10 | Stepped-time cadence in frames per second. |
| `boil` | enum: on, off | on | 2-frame edge jitter, seeded per step. Off holds dead still. |
| `accent` | enum: green, blue, violet | green | Lead shape color: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the settled collage holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
