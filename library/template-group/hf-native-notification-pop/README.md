# Native Notification Pop

![preview](preview.webp)

One system-faithful notification banner (iOS or macOS) drops in over any scene on an accurate interruptible spring: fast arrival, soft overshoot, settled mass, backdrop blur, app dot, title, one body line. Holds; tucks away only via exit.

- **Id:** `hf-native-notification-pop` · **Category:** mock-ui · **Shape:** 16:9 (1920x1080) · **Length:** 3 s
- **From:** HyperFrames registry (HyperFrames registry: native-notification-pop)

## When to use it

Use it for a chat, message or notification re-enacted.

- demonstrate

## How to fill it

`native-notification-pop.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="native-notification-pop.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | string | Render complete | The notification title line. |
| `body` | string | launch-cut.mp4 is ready to preview | One body line. Long lines truncate with an ellipsis. |
| `app_label` | string | HyperFrames | Small-caps app name row beside the app dot. |
| `os` | enum: ios, macos | ios | Banner geometry and placement: wide centered iOS or compact top-right macOS. |
| `at` | number | 0.3 | Seconds after mount start when the banner drops in. |
| `accent` | enum: green, blue, violet | green | App dot color. |
| `exit` | enum: none, fade, up | none | None holds the banner; up tucks it back off the top; fade fades it in place. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.24, 0.75, 1.26, 1.8, 2.34, 2.82 s
- `preview.webp`: looping preview
