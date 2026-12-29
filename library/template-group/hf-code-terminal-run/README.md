# Code Terminal Run

![preview](preview.webp)

A token-chrome terminal panel runs one command: the prompt line types deterministically behind an integer-cycle caret, executes after a beat, and output lines print one per cue before a fresh prompt appears.

- **Id:** `hf-code-terminal-run` · **Category:** code · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: code-terminal-run)

## When to use it

Use it for showing code, a diff or a terminal.

- demonstrate

## How to fill it

`code-terminal-run.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="code-terminal-run.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `prompt_glyph` | string | $ | Leading glyph before the command and the trailing prompt. Empty string hides it. |
| `cadence` | enum: uniform, human | human | Keystroke rhythm: uniform fixed steps or seeded human chunks. |
| `cues` | string |  | Comma-separated seconds relative to mount start; cue N sets when output line N prints. Empty uses the authored rhythm. |
| `accent` | enum: green, blue, violet | green | Color of the prompt glyph and caret. |
| `exit` | enum: none, fade, up | none | Outgoing transition. Frame roots own transitions; none holds the end frame. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
