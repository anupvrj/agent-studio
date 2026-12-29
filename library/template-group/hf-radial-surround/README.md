# Radial Surround

![preview](preview.webp)

Labeled hairline chips assemble around a centered subject on an elliptical ring, then optionally converge inward with a subtle edge dim. The center never moves: surrounded, not zoomed.

- **Id:** `hf-radial-surround` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: radial-surround)

## When to use it

Use it for a small move inside a bigger scene.

- agitate

## How to fill it

`radial-surround.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="radial-surround.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `center_label` | string | Your team | Label on the default center token card. |
| `chips` | string | Docs,Tickets,Dashboards,Inbox,Chat,Sheets | Comma-separated chip labels that surround the center (up to 12). |
| `close_in` | boolean | true | Converge the ring inward with a subtle edge dim after assembly. The center never moves. |
| `cues` | string |  | Comma-separated per-chip entrance times in seconds. Blank entries use the default cascade. |
| `accent` | enum: green, blue, violet | green | Accent token family used by the center card tint. |
| `exit` | enum: none, fade, up | none | How the surrounded stage leaves the frame. Default none: the crowded hold ends the film. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
