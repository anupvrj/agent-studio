# Separator

![preview](preview.webp)

A one-pixel structural separator with horizontal and vertical variants plus a seek-safe progress reveal

- **Id:** `hf-separator` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: separator)

## When to use it

Use it for a small move inside a bigger scene.

## How to fill it

`separator.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `orientation` | enum: horizontal, vertical | horizontal | Which way the rule runs, and so which way the reveal travels. |
| `thickness` | enum: hairline, medium, bold | hairline | Size of the rule across its short edge, from a 1px hairline to a 4px bar. |
| `tone` | enum: neutral, accent, warning | neutral | Colour of the revealed fill: neutral grey, the theme accent, or the warning hue. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
