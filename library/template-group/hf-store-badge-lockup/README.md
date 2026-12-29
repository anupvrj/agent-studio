# Store Badge Lockup

![preview](preview.webp)

Settles a short headline above equal-size App Store and Google Play badges as a token-driven mobile end-card call to action.

- **Id:** `hf-store-badge-lockup` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: store-badge-lockup)

## When to use it

Use it for showing how an app or a page is used.

- ask

## How to fill it

`store-badge-lockup.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="store-badge-lockup.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `headline` | string | Get the app | Short action line shown above the store badges. |
| `showApple` | enum: yes, no | yes | Show or hide the App Store badge. |
| `showGoogle` | enum: yes, no | yes | Show or hide the Google Play badge. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
