# Oscilloscope Trace

![preview](preview.webp)

CRT oscilloscope beam sweeping a waveform across a 10x8 graticule, with closed-form phosphor persistence: the tail decays as exp(-age/tau) and brightens where the beam slows

- **Id:** `hf-oscilloscope-trace` · **Category:** chart · **Shape:** 16:9 (1920x1080) · **Length:** 6 s
- **From:** HyperFrames registry (HyperFrames registry: oscilloscope-trace)

## When to use it

Use it for a comparison or change in numbers.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `waveform` | enum: sine, square, triangle, data | sine | Waveform |
| `frequency` | number | 12 | Signal frequency |
| `amplitude` | number | 3 | Amplitude |
| `persistenceMs` | number | 100 | Phosphor persistence (tau) |
| `phosphorColor` | color | #5dff8f | Phosphor colour |
| `sweepRate` | number | 5 | Sweep rate |
| `dataSeries` | string |  | Data series (waveform=data) |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
