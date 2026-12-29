---
name: reel-render-115x
description: Render a HyperFrames reel at 1x, then make the posted 1.15x version with ffmpeg (H.264, AAC 192k, -14 LUFS, faststart), plus a cover frame, 3 thumbnail options and the VO as MP3. Use for the render stage.
---

# Render and 1.15x delivery

1. In `06-edit/`: `node <studio>/.claude/skills/hyperframes/scripts/plugin-cli.mjs render -o ../08-exports/<slug>-1x.mp4` (this is `npx hyperframes render`, run the way the installed `hyperframes` skill says).
2. **Check the voice handoff first.** If `06-voice/handoff.json` (or the voice stage folder) has `pace.effective_speedup` of 1.1 or more, the project is already at posted speed: the 1x render IS the final, so only loudness-normalise and encode it (no setpts/atempo). Only for old projects whose voice was recorded at 1x, make the posted version (the user's original method):
```
ffmpeg -i <slug>-1x.mp4 -filter_complex "[0:v]setpts=PTS/1.15,fps=30[v];[0:a]atempo=1.15,loudnorm=I=-14:TP=-1.5:LRA=11[a]" -map "[v]" -map "[a]" -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart <slug>-final.mp4
```
3. Check with ffprobe: 1080×1920, 30 fps, duration ≤ 180 s, audio present to the end.
4. `cover.jpg`: the strongest frame of the hook (readable text, face or key visual), 1080×1920.
5. Three thumbnail options `thumb-1.jpg`…`thumb-3.jpg` from different beats (the installed `video-thumbnail-and-copy` skill can help).
6. Copy the VO as `vo.mp3` (192 kbps) into `08-exports/`.
7. Never overwrite an earlier export: re-renders become `-v2`, `-v3`.
