# Tabs Slide Indicator

![preview](preview.webp)

A pill indicator transition that slides between active tabs

- **Id:** `hf-tabs-slide-indicator` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: tabs-slide-indicator)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`tabs-slide-indicator.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `accent` | enum: ink, green, blue, violet | ink | Fill of the sliding pill. ink is literal; the rest ride the composition theme tokens. |
| `width` | enum: compact, standard, wide | standard | Width of one tab. The slide the timeline drives is scaled to match, so the pill still lands on the next tab. |
| `shape` | enum: pill, rounded, square | pill | Corner radius of the track and the pill. |
| `labels` | string | Plan,Debug,Ask | The tab names, separated by commas. Two or more names rebuild the row. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
