# Facet Morph

![preview](preview.webp)

A faceted low-poly mass of 36 triangles continuously reshapes between three authored silhouettes (blob, mark, badge) with per-facet flat shading that recomputes as the vertices move. Light reads from the upper left; lit facets lift toward a pale accent-tinted tone while turned-away facets fall toward near-black. One calm continuous morph, then a settled hold.

- **Id:** `hf-facet-morph` · **Category:** reveal · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: facet-morph)

## When to use it

Use it for bringing one element in.

- reveal

## How to fill it

`facet-morph.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="facet-morph.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `forms` | string | blob,mark,badge | Comma-separated silhouette sequence from blob, mark, badge. |
| `hold_last` | boolean | true | True settles dead still on the final silhouette; false keeps the mass slowly breathing through the hold. |
| `accent` | enum: green, blue, violet | green | Tint of the lit facets. |
| `exit` | enum: none, fade, up | none | Outgoing transition. None holds the settled mass. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
