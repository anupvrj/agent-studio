# Micro Transitions

![preview](preview.webp)

A transitions.dev-inspired pack of badge, dropdown, modal, tabs, tooltip, and success-check micro transitions

- **Id:** `hf-micro-transitions` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: micro-transitions)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`micro-transitions.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `badge` | string | 3 | Count inside the notification badge on the bell. |
| `tooltip` | string | Copied | Wording inside the small dark tooltip. |
| `tone` | enum: red, amber, violet | red | Colour of the notification badge chip. |
| `travel` | enum: close, standard, far | standard | Scales how far every panel starts from its resting place before it settles. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
