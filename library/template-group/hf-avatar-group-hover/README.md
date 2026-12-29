# Avatar Group Hover

![preview](preview.webp)

A distance-falloff avatar group lift with bouncy hover return

- **Id:** `hf-avatar-group-hover` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: avatar-group-hover)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`avatar-group-hover.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | enum: small, standard, large | standard | Avatar diameter, with the initials scaling alongside it. |
| `overlap` | enum: tight, standard, loose | standard | How far each avatar tucks under the one before it, as a share of its own diameter. |
| `accent` | enum: blue, violet, green | blue | Colour the avatar gradient resolves into. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
