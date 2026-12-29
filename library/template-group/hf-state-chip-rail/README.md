# State Chip Rail

![preview](preview.webp)

A rail of mono status chips advances a seek-safe data-state snap machine on a cue schedule: active chip ink on surface, done chips dim, pending chips hollow, optional badges pop beside one state.

- **Id:** `hf-state-chip-rail` · **Category:** chart · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: state-chip-rail)

## When to use it

Use it for a comparison or change in numbers.

- demonstrate

## How to fill it

`state-chip-rail.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="state-chip-rail.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `states` | string | Queued,Reading,Drafting,Done | Comma-separated chip labels in machine order (2 to 8 states). |
| `times` | string |  | Comma-separated activation times in seconds, one per advance (state 1 onward). Blank entries use the default even rhythm. |
| `badge_state` | number | 1 | Index of the state the badges pop beside. |
| `badges` | string |  | Comma-separated badge labels shown beside the badge state. Empty disables. |
| `accent` | enum: green, blue, violet | green | Accent token family used by the active chip. |
| `exit` | enum: none, fade, up | none | How the rail leaves the frame. Default none: the hold ends the film. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
