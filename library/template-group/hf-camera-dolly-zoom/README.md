# Dolly Zoom (Vertigo Shot)

![preview](preview.webp)

Camera tracks toward or away from the subject while the field of view changes the opposite way, so the subject holds its frame size while the background collapses behind it or rushes in. Focal length is solved from dolly distance every frame against d * tan(FOV/2) = const, not keyframed beside it. Requires depth: the subject sits on the z = 0 plane and the content behind it must be layered or genuinely 3D (translateZ at two or more distinct depths) -- a flat element gains nothing from this move.

- **Id:** `hf-camera-dolly-zoom` · **Category:** camera · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: camera-dolly-zoom)

## When to use it

Use it for moving through a still image or a scene.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `direction` | enum: out, in | out | Dolly direction |
| `strength` | number | 2 | Move strength (end / start distance ratio) |
| `subjectDistance` | number | 1400 | Camera-to-subject distance at the start of the move |
| `easing` | enum: none, sine.inOut, power1.inOut, power2.inOut, power3.inOut | power2.inOut | Dolly easing |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
