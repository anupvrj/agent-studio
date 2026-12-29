# Notification Pileup

![preview](preview.webp)

Mobile notification cards arrive faster and faster, each new alert pushing the existing stack downward into a dense, anxious tower.

- **Id:** `hf-notification-pileup` · **Category:** mock-ui · **Shape:** 16:9 (1920x1080) · **Length:** 8 s
- **From:** HyperFrames registry (HyperFrames registry: notification-pileup)

## When to use it

Use it for a chat, message or notification re-enacted.

- agitate

## How to fill it

`notification-pileup.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="notification-pileup.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `count` | number | 7 | Number of notification cards in the final pile. |
| `speed` | number | 1 | Pacing multiplier for the accelerating notification arrivals. |
| `showBadges` | enum: yes, no | yes | Show or hide unread count badges on the notification cards. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.64, 2, 3.36, 4.8, 6.24, 7.52 s
- `preview.webp`: looping preview, played at 2x
