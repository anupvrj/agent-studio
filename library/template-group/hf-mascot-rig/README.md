# Mascot Rig

![preview](preview.webp)

A speech-bubble mascot built as a layered SVG rig that changes expression and pose on cue - happy, sad or surprised, looking around, blinking, pointing, waving, cheering, drooping and perking up. Mount it to play one action, or cue it from your own timeline through a small window.mascotRig API that scopes every cue to one rig, so several mascots can share a page

- **Id:** `hf-mascot-rig` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 8.6 s
- **From:** HyperFrames registry (HyperFrames registry: mascot-rig)

## When to use it

Use it for a small move inside a bigger scene.

## How to fill it

`mascot-rig.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="mascot-rig.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `action` | enum: wave, cheer, point-left, point-right, sad, surprised | wave | What the mascot does after it pops in and glances around. |
| `size` | number | 72 | Rig height as a percentage of the frame's short side. |
| `body` | color | #ececed | Body and arm fill. |
| `ink` | color | #18181b | Outlines, eyes, mouth, brows and feet. |
| `cheek` | color | #c6c6c7 | Cheek fill, shown on the happy mood. |
| `accent` | color | #ff5b36 | The antenna dot, the one accent element. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.69, 2.17, 3.64, 5.2, 6.76, 8.15 s
- `preview.webp`: looping preview, played at 2x
