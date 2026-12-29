# Trust Strip

![preview](preview.webp)

A monochrome trust row of wide-tracked mono wordmarks that fade in with an opacity-only left-to-right stagger, then hold dead still.

- **Id:** `hf-trust-strip` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: trust-strip)

## When to use it

Use it for a small move inside a bigger scene.

- prove

## How to fill it

`trust-strip.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="trust-strip.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `marks` | string | Northwind, Acme Corp, Globex, Initech, Umbra | Comma-separated wordmark texts (3 to 7 recommended). |
| `tone` | enum: muted, ink | muted | Mark color: quiet muted or full-contrast ink. |
| `cues` | string |  | Comma-separated reveal starts in seconds from mount start. Empty uses the authored 0.15s stagger. |
| `accent` | enum: green, blue, violet | green | Faint palette tint mixed into the mark color. |
| `exit` | enum: none, fade, up | none | End-of-clip behavior. None holds to the last frame. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
