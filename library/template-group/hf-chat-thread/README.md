# Chat Thread

![preview](preview.webp)

The measured conversation as one mountable scene at full fidelity: status bar, back badge, avatar and name pill, bubbles with real iMessage tails, a Delivered receipt, large emoji rows, a media placeholder, a link card, and typing dots holding the beat. Every message picks its type by prefix - recv:/sent: text, emoji: a large row, img media, card:Title~domain a link card - and heights are measured at mount so any thread fits

- **Id:** `hf-chat-thread` · **Category:** mock-ui · **Shape:** 16:9 (1920x1080) · **Length:** 12 s
- **From:** HyperFrames registry (HyperFrames registry: chat-thread)

## When to use it

Use it for a chat, message or notification re-enacted.

## How to fill it

`chat-thread.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="chat-thread.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `contact` | string | Rachel | Name in the thread header; the avatar shows its first letter. |
| `unread` | number | 12 | Count in the back-button badge. 0 hides it. |
| `messages` | string | recv:what r u using for the launch video??\|sent:wait look… | Pipe-separated thread. Each entry picks its type by prefix: recv: or sent: for a text bubble, emoji: for a large emoji row, img for a media placeholder,… |
| `beat` | number | 1.7 | Seconds between message arrivals. |
| `dots` | enum: on, off | on | Show the three-dot indicator before received messages. |
| `receipt` | enum: on, off | on | Show Delivered under the last sent bubble, as iMessage does. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.96, 3, 5.04, 7.2, 9.36, 11.28 s
- `preview.webp`: looping preview, played at 2x
