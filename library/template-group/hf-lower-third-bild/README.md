# Lower Third — BILD Style

![preview](preview.webp)

News-style lower third with tight-fit text boxes: white headline bar with red drop-shadow, red sub-line with white drop-shadow.

- **Id:** `hf-lower-third-bild` · **Category:** lower-third · **Shape:** 16:9 (1920x1080) · **Length:** 8 s
- **From:** HyperFrames registry (HyperFrames registry: lower-third-bild)

## When to use it

Use it for naming a person, place or source over footage.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `TXT_MAIN_1_Line` | string | BILD EXKLUSIV |  |
| `TXT_SUB` | string | Sonderbericht |  |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.64, 2, 3.36, 4.8, 6.24, 7.52 s
- `preview.webp`: looping preview, played at 2x
