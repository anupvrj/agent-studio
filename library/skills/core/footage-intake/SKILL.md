---
name: footage-intake
description: "Prepare the user's raw talking-head footage for editing: normalise to 1080x1920, find face and screen parts, silences and retakes, and make contact sheets. Use for the first stage of the head-talk pipeline."
---

# Footage intake

Toolkit reference: `<studio>/library/toolkits/talking-head/README.md` and `prep.py` (needs Python with numpy, opencv-python-headless, pillow, imageio-ffmpeg, ai-edge-litert).

1. The goal names the footage file(s). Check each with ffprobe: resolution, fps, duration, audio.
2. Normalise to `source.mp4`: 1080×1920, 30 fps (25 if the source is 25), H.264, AAC 48 kHz. Crop to 9:16 around the face; never stretch.
3. Measure with HyperFrames' CLI (`node <studio>/.claude/skills/hyperframes/scripts/plugin-cli.mjs measure face|cuts|frames --every 2 <video> --json`; see the `hyperframes-cli` skill) for face position, screen parts and frames. Use ffmpeg `silencedetect=n=-35dB:d=0.5` for silences. Read the frame images to see the footage.
4. Write `footage.json`: duration, fps, silences `[{start,end}]`, parts `[{start,end,kind:"face"|"screen"}]`, loud or clipped spots.
5. Contact sheets in `sheets/` (one frame every 2 s) so later stages can see the footage.
Keep the original file untouched; work on copies.
