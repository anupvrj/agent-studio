# Agent Cursor

![preview](preview.webp)

An AI agent operating a UI: a cursor with an accent name label that types out each step, clicks each target with a small ring, and ends on a check.

- **Id:** `hf-agent-cursor` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4.8 s
- **From:** HyperFrames registry (HyperFrames registry: agent-cursor)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`agent-cursor.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="agent-cursor.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `agent_name` | string | Agent | Agent name |
| `steps` | string | Reading the page,Opening Settings,Turning on backups,Done | Comma-separated: a reading line, one line per target, then a done line. |
| `targets` | string | 25,47;76,30 | Semicolon-separated x,y points in percent of the frame. |
| `accent` | color | #0a84ff | Accent |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.39, 1.21, 2.03, 2.9, 3.77, 4.54 s
- `preview.webp`: looping preview, played at 1.61x
