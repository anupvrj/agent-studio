# Avatar Cloud

![preview](preview.webp)

Lettermark avatars populate a loose elliptical cloud while fine SVG links draw between the community and its central proof label.

- **Id:** `hf-avatar-cloud` · **Category:** social-overlay · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: avatar-cloud)

## When to use it

Use it for a post, comment or follow prompt.

- prove

## How to fill it

`avatar-cloud.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="avatar-cloud.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `avatarCount` | number | 10 | Number of lettermark avatars in the network cloud. |
| `showLinks` | enum: yes, no | yes | Show or hide the connecting network lines. |
| `label` | string | 50k builders | Community proof copy shown in the center hub. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
