# Scroll Feed

![preview](preview.webp)

A loop-friendly column of varied skeleton post cards scrolls upward with subtle motion trails and an agitated pace.

- **Id:** `hf-scroll-feed` · **Category:** effect · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: scroll-feed)

## When to use it

Use it for a texture or look on top of another scene.

- demonstrate

## How to fill it

`scroll-feed.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="scroll-feed.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `speed` | enum: doom, frantic | doom | Pace of the upward feed movement. |
| `card_count` | number | 6 | Number of skeleton posts in one repeated feed cycle. |
| `cues` | string |  | Comma-separated seconds (from mount start); each cue advances the feed by one card. Empty synthesizes evenly spaced flicks, one per card. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the feed scrolls until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
