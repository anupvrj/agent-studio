# Titlecard Lockup

![preview](preview.webp)

The calm breather titlecard: an optional mono kicker fades up, the wordmark settles dead-center with one restrained move, a hairline rule draws left to right, a mono label fades beneath, and the lockup holds truly still.

- **Id:** `hf-titlecard-lockup` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: titlecard-lockup)

## When to use it

Use it for one short line said big.

- orient

## How to fill it

`titlecard-lockup.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="titlecard-lockup.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `wordmark` | string | HYPERFRAMES | Display wordmark that settles dead-center. |
| `label` | string | WRITE HTML. RENDER VIDEO. | Mono caption under the rule. Empty hides it. |
| `kicker` | string | INTRODUCING | Small mono label above the wordmark. Empty hides it. |
| `rule` | enum: show, hide | show | Hairline rule drawn left to right under the wordmark. |
| `accent` | enum: green, blue, violet | green | Contract color carried by the hairline rule. |
| `exit` | enum: none, fade, up | none | Optional departure. Frame roots own transitions, so none is the default. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
