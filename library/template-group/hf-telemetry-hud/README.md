# Telemetry HUD

![preview](preview.webp)

Quiet mono debug-HUD readouts frame a slotted subject: corner brackets draw on, label:value lines tick their values on cues, one readout emphasized in accent. The subject never moves; the HUD breathes zero.

- **Id:** `hf-telemetry-hud` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: telemetry-hud)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`telemetry-hud.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="telemetry-hud.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `readouts` | string | fps:59.94,latency:11.8 ms,gpu:38%,heap:1.2 GB | Comma-separated label:value pairs, up to 8. The first colon splits label from value. |
| `emphasize` | number | 0 | Index of the readout rendered in the accent color. -1 disables. |
| `cues` | string |  | Comma-separated seconds relative to mount start; cue N starts readout N value tick. Empty uses the authored rhythm. |
| `accent` | enum: green, blue, violet | green | Color of the emphasized readout. |
| `exit` | enum: none, fade, up | none | Outgoing transition. Frame roots own transitions; none holds the end frame. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
