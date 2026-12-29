---
name: run-handoff
description: "Run folder contract for Agent Studio video pipelines: where a stage reads inputs, where it writes outputs, and the handoff.json every stage must finish with. Use in every pipeline stage."
---

# Run folder and handoff contract

Every pipeline run lives in `projects/<run-id>/` inside the suite folder. Each stage gets its own folder, `NN-<stage-id>/` (for example `02-script/`). The run prompt tells you the exact folder and the input files. Trust the run prompt over the layout below if they differ.

```
projects/<run-id>/
  00-brief/brief.md      goal, the user's answers, defaults used
  01-research/           research.md, facts.json, sources.json
  02-script/             script.md, beats.json
  03-voice/              vo.wav, vo.mp3, vo_beatNN.wav, words.json
  04-storyboard/         storyboard.json, storyboard.png, assets/, LICENSES.md
  05-audio/              cues.json, music_plan.json, stems/, mix_preview.wav, loudness.json
  06-edit/               HyperFrames project
  07-validation/         report.md, validation.json, contact-sheets/
  08-exports/            <slug>-final.mp4, <slug>-1x.mp4, cover.jpg, vo.mp3
  09-publish/            caption.md, zoho.json
  logs/                  written by the Studio, do not touch
```

## Rules
1. Read only the input files the run prompt lists, plus the brief and shared libraries (`library/`, `packs/`). Never edit another stage's folder.
2. Write every declared output file. A missing output fails the stage.
3. Use a short slug for the run (from the brief title, lowercase-with-dashes) in export names.
4. Finish by writing `handoff.json` in your stage folder:

```json
{
  "status": "ok",            // ok | failed | needs_input
  "outputs": ["beats.json", "script.md"],
  "summary": "Three short lines on what you made and any choice you made for the user.",
  "questions": [],           // questions for the user, only if status is needs_input
  "next_hint": "What the next stage should pay attention to."
}
```

5. Use `failed` with a clear one-line reason in `summary` when you cannot do the job (missing input, tool error, budget hit). Never fake an output.
6. Log anything that spent money (ElevenLabs credits, paid APIs) in `spend.json` in your stage folder: `[{"what": "tts beat 03", "credits": 120}]`.
