# Text State Swap

![preview](preview.webp)

A text state swap primitive with outgoing blur and incoming lift

- **Id:** `hf-text-state-swap` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: text-state-swap)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`text-state-swap.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `from-text` | string | Saving draft | The outgoing label, on screen before the swap. |
| `to-text` | string | Saved | The incoming label, on screen after the swap. It rests hidden until the timeline reveals it. |
| `distance` | enum: close, standard, far | standard | Scales the vertical offset the timeline drives, so each label covers a shorter or longer run in the same time. |
| `tone` | enum: ink, paper, accent | ink | Label colour: ink for light frames, paper for dark ones, accent rides --brand. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
