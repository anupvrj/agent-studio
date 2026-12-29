# Torn Paper Rip

![preview](preview.webp)

A fibrous paper tear runs across the frame: the torn sheet shows its white paper core along the edge and lifts away on a soft shadow, leaving the next scene standing.

- **Id:** `hf-torn-paper-rip` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 2.4 s
- **From:** HyperFrames registry (HyperFrames registry: torn-paper-rip)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`torn-paper-rip.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="torn-paper-rip.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `direction` | enum: left-to-right, right-to-left | left-to-right | Which way the tear travels across the frame. |
| `tone` | enum: cream, kraft, white | cream | Color of the exposed paper cross-section riding the tear. |
| `roughness` | number | 55 | How jagged and fibrous the tear edge is. Low is a clean deckle edge, high is roughly torn. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.19, 0.6, 1.02, 1.45, 1.89, 2.27 s
- `preview.webp`: looping preview
