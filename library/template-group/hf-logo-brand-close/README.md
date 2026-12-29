# Logo Brand Close

![preview](preview.webp)

A display-scale wordmark cascades letter by letter into a centered lockup, the accent brand period lands last, an optional tagline and wide-tracked mono URL settle beneath, and the finished identity holds dead still to the end of the film.

- **Id:** `hf-logo-brand-close` · **Category:** logo-outro · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: logo-brand-close)

## When to use it

Use it for the brand at the end or a tool being introduced.

- celebrate

## How to fill it

`logo-brand-close.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="logo-brand-close.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `wordmark` | string | HYPERFRAMES | Brand name whose letters cascade into the centered lockup. |
| `tagline` | string | Write HTML. Render video. | Optional tagline that settles beneath the wordmark. Empty hides it. |
| `url` | string | hyperframes.heygen.com | Optional mono URL line beneath the tagline. Empty hides it. |
| `accent` | enum: green, blue, violet | green | Contract color used by the brand period at the end of the wordmark. |
| `exit` | enum: none, fade, up | none | Optional departure. Films end on the still hold, so the default is none. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
