# Chat Message

![preview](preview.webp)

One message arrives on the measured entry - scale 0.75, 0.12s, growing from its sender's corner. The type is an enum switched like marker-highlight's style: a received or sent bubble with a real tail, a large emoji row, an image, or a link card with title and domain. The atom that chat-thread builds conversations from

- **Id:** `hf-chat-message` · **Category:** mock-ui · **Shape:** 16:9 (1920x1080) · **Length:** 12 s
- **From:** HyperFrames registry (HyperFrames registry: chat-message)

## When to use it

Use it for a chat, message or notification re-enacted.

## How to fill it

`chat-message.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="chat-message.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `type` | enum: recv, sent, emoji, img, card | sent | Which message form arrives. |
| `text` | string | wait look 👀 | Bubble text, or the emoji row for the Emoji type. |
| `cardTitle` | string | HyperFrames — Write HTML, render pixel-perfect video | Link-card title (Link card type only). |
| `cardDomain` | string | hyperframes.heygen.com | Link-card domain line (Link card type only). |
| `tail` | enum: on, off | on | The bubble tail anchoring the message to its side. |
| `delivered` | enum: on, off | on | The receipt under a sent message. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.96, 3, 5.04, 7.2, 9.36, 11.28 s
- `preview.webp`: looping preview, played at 2x
