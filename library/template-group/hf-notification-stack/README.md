# Notification Stack

![preview](preview.webp)

1 to 5 token notification cards slide-settle into a vertical stack on cues, newest on top; one card grows slightly and brightens as the focus while the rest dim by position.

- **Id:** `hf-notification-stack` · **Category:** mock-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: notification-stack)

## When to use it

Use it for a chat, message or notification re-enacted.

- demonstrate

## How to fill it

`notification-stack.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="notification-stack.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `titles` | string | Build queued,Checks passed,Deploy live | Comma-separated card titles (1 to 5 cards). |
| `bodies` | string | Pipeline started for main,All 42 checks green,Now serving… | Comma-separated body lines matched to titles by index. Blank entries hide that body line. |
| `expand` | number | -1 | Index of the focus card in the titles list. -1 focuses the newest card (top of the stack). |
| `cues` | string |  | Comma-separated per-card arrival times in seconds. Blank entries use the default rhythm. |
| `accent` | enum: green, blue, violet | green | Accent token family used by the icon dots. |
| `exit` | enum: none, fade, up | none | How the stack leaves the frame. Default none: the hold ends the film. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
