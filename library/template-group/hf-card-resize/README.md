# Card Resize

![preview](preview.webp)

A transitions.dev-inspired card resize primitive that expands a compact card into a detail panel

- **Id:** `hf-card-resize` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: card-resize)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`card-resize.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `surface` | enum: paper, ink | paper | Card colour scheme: paper is the original white card, ink is a dark card for dark frames. |
| `accent` | enum: ocean, forest, ember | ocean | Treatment of the media thumbnail: a plain plate, a hatched surface, or an image plate with a horizon-and-disc glyph. |
| `elevation` | enum: flat, raised, floating | raised | How far the card lifts off the frame, from a contact shadow to a deep drop. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
