# Constellation Hub

![preview](preview.webp)

Feature nodes brighten in narration order as real-length SVG connectors draw outward from a fixed central hub, then settle into one lockup.

- **Id:** `hf-constellation-hub` · **Category:** reveal · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: constellation-hub)

## When to use it

Use it for bringing one element in.

- exhibit

## How to fill it

`constellation-hub.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="constellation-hub.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `hub_label` | string | Product | Text displayed inside the fixed central hub. |
| `nodes` | string | Capture,Compose,Render,Share | Comma-separated feature labels introduced in narration order. |
| `cues` | string |  | Comma-separated seconds (from mount start) for each node reveal. Empty keeps the authored even spread. |
| `accent` | enum: green, blue, violet | green | Highlight color used by the hub, connectors, and active nodes. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the lockup holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
