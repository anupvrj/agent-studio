# Scroll Camera Story

![preview](preview.webp)

A compressed forced-scroll cinematic pass: a tall scene of slotted sections travels past the camera top to bottom, depth layers parallax at different rates, each section rises as the camera reaches it, and the pass decelerates into a held final section.

- **Id:** `hf-scroll-camera-story` · **Category:** camera · **Shape:** 16:9 (1920x1080) · **Length:** 5.5 s
- **From:** HyperFrames registry (HyperFrames registry: scroll-camera-story)

## When to use it

Use it for moving through a still image or a scene.

- demonstrate

## How to fill it

`scroll-camera-story.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="scroll-camera-story.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `sections` | number | 3 | How many skeleton sections ride the pass. A sections slot overrides this with its own child count. |
| `travel` | number | 220 | Total camera travel in cqh. The world is 100 + travel cqh tall. |
| `cues` | string |  | Comma-separated seconds: arrival times for the sections after the first. Empty keeps the authored default rhythm. |
| `accent` | enum: green, blue, violet | green | Token the skeleton accents and foreground motes ride. |
| `exit` | enum: none, fade, up | none | Optional departure. None holds the final section. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.44, 1.38, 2.31, 3.3, 4.29, 5.17 s
- `preview.webp`: looping preview, played at 1.83x
