# Repo / website wall (hook)

![preview](preview.webp)

Dark stage. Everything is on screen at frame 1: a curved 3D wall of five real pages (repos, sites) behind a big headline + serif key line and a large hero logo tile. The camera pushes in (1 to 1.09); the key line and logo pulse on the cue word. The fifth page can be a blurred, ringed teaser. Pair with transition_out zoom-through.

- **Id:** `repo-wall` · **Category:** hook · **Shape:** 9:16 (1080x1920) · **Length:** 3.1 s
- **From:** Our library (library/templates/repo-wall)

## When to use it

Use it for the first 1-3 seconds, to state the promise or the tension.

- opening hook over real proof (repos, tools, sites)
- recap at the end with the same wall
- 'X = Y' claim with a brand logo

## How to fill it

In a pipeline, use `"template": "repo-wall"` with these settings as `props` in storyboard.json; `steps/compile.mjs` fills it with no AI. By hand: copy this folder to your project and change the words in design.html.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `headline` | text | Claude = | max 9 characters |
| `headline_key` | text | top engineers | max 13 characters |
| `pages` | list | ["assets/repo-agent-skills-dark.png","assets/repo-docs-kit-… | 5 tall page captures (dark-mode GitHub pages work best, ~820 px wide); cycled if fewer; max 5 items |
| `teaser_last` | boolean | true |  |
| `hero_logo` | image | assets/claude.svg |  |
| `hero_bg` | color | linear-gradient(160deg,#E88B69,#D97757 45%,#B9583A) |  |
| `hero_bg_glow` | color | #D97757 |  |
| `pulse_at` | number | 1.44 |  |

## Style

Designed in the `default` theme. Colours and fonts come from the CSS variables at the top of design.html (--c-bg, --c-ink, --c-accent, --font-head...), so change those rather than single elements. Keep key text out of the top 220 px and bottom 420 px.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.25, 0.79, 1.33, 1.9, 2.47, 2.98 s
- `preview.webp`: looping preview, played at 1.06x
