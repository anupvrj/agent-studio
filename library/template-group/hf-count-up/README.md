# Count Up

![preview](preview.webp)

A token-native stat counter that eases between values, counting up or down, and lands with a restrained scale pulse.

- **Id:** `hf-count-up` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 3 s
- **From:** HyperFrames registry (HyperFrames registry: count-up)

## When to use it

Use it for a small move inside a bigger scene.

- prove

## How to fill it

`count-up.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="count-up.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `start` | number | 0 | First value shown by the count. |
| `end` | number | 100 | Final value where the count lands. |
| `prefix` | string |  | Optional text shown before the value. |
| `suffix` | string | % | Optional text shown after the value. |
| `accent` | enum: green, blue, violet | green | Color used by the count. |
| `glow` | boolean | false | Optional soft accent glow under the count. Off by default. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the landed value holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.24, 0.75, 1.26, 1.8, 2.34, 2.82 s
- `preview.webp`: looping preview
