# Reel editing toolkit

This toolkit turns raw talking-head footage into an edited 9:16 reel. It uses the soft-SaaS templates described in `TEMPLATES.md`.

## Pipeline

| Step | Command | Output |
|---|---|---|
| 1. Prep | `python3 prep.py RAW.mp4 WD` | `source.mp4` (1080x1920, 25fps), `footage.json` (face/screen parts, silences), contact sheets in `sheets/` |
| 2. Transcribe | `python3 transcribe.py WD/source.mp4 WD` | `words.json`, `transcript.md`. Hinglish only, in Latin letters. Needs faster-whisper, so run it where models can download (the Mac) |
| 2b. Fix words | edit `WD/fixes.json` | `{"map": {"wrong": "right"}, "timed": [[t, "wrong", "right"]]}` |
| 3. Split | `python3 split.py WD` | `scenes.json`, `scenes.md`, `clips/sceneNN.mp4` (scenes of 10s or less, pauses over 0.7s jump-cut) |
| 4. Plan | write `WD/music.json` and `WD/plans/sNN.py` | One plan per scene, declaring `MAIN`/`ACCENTS` (see `plan_example_scene02.py`) |
| 5. Render | `python3 render_all.py WD -j 3` | `out/sceneNN.mp4`. Checks variety first; `--check` only checks, `--only 2,5` renders just those scenes |
| 5b. Preview | `python3 WD/plans/sNN.py --preview 1.0,3.5,6` | `out/previewNN.jpg` |
| 6. Stitch | `python3 stitch.py WD` | `final.mp4` |
| Review | `python3 review.py VIDEO JPG` | Contact sheet, one frame every 0.5s |

`WD` is one folder per video, for example the stage folder of a run.

## Requirements

- Python 3 with numpy, opencv-python-headless, pillow, imageio-ffmpeg and ai-edge-litert.
- faster-whisper is needed for transcription only.
- indic-transliteration is optional, for converting Devanagari output to Latin letters.
- Fonts and the head-tracking model ship in this folder (`fonts/`, `selfie_seg.tflite`).

## Files

- `tpl.py`: the templates (look, captions, face-on, full-screen inserts, screen, transitions, audio).
- `runner.py`: the Scene renderer (grade, camera punch-ins, inserts, captions, music and SFX mix).
- `plan_lib.py`: helpers for plan files (`SceneCtx`: scene words with jump cuts applied, word times, music slice).
