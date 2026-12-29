---
name: project-folders
description: "Where every file of a video project lives: raw-footage, reference, components, sounds-music, assets, plus one stage folder per step. Use in every pipeline stage before reading or writing files."
---

# Project folders

Every run is one video project in `projects/<run-id>/`. The run prompt gives the absolute paths. `PROJECT.md` in the project root says the same.

| Folder | What goes in it | Who writes |
|---|---|---|
| `raw-footage/` | the user's own recordings, screen recordings, screenshots. **Can be empty.** | A (via chat), footage-intake |
| `reference/` | `source/` (downloaded reference videos), `frames/`, `audio/`, `breakdown.md`, `shots.json`, `hooks.md`, `style-guide.md`, `style.json` | reference agents |
| `components/` | Reusable HyperFrames components for this video: titles, cards, lower thirds, news clippings, charts | screen-writer, video-editor |
| `sounds-music/` | Music beds, SFX, voice-over (`vo.wav`, `vo.mp3`) and stems | voice, bgm-sfx, mixer |
| `assets/` | Stock photos and footage, news sources, logos, icons, and `assets/LICENSES.md` (one line per file) | asset hunter, screen-writer |
| `00-brief/` | The brief, and the user's documents in `00-brief/files/` | Studio |
| `NN-<stage>/` | Your notes and `handoff.json` (see `run-handoff`) | each stage |

## Outside the project
- `<studio>` in a skill or rule means the Studio folder: the one that holds `pipelines/`, `library/` and `steps/`. Your task names its full path. Write that path in place of `<studio>`.
- The voice, the music folder and the brand folder are the user's own choices in Settings. Your task names them. Never guess one.

## Rules
- Put shared material in the shared folder, not only in your stage folder, so later agents find it. Still write the outputs your stage lists, and `handoff.json`.
- Never delete or overwrite another agent's files. Add new versions as `name-v2.ext`.
- Name files so a human can scan them: `s04-headline-clipping.png`, `hook-0s-3s.mp4`.
- When `raw-footage/` is empty, the video is built from `components/` (HyperFrames) and `assets/`.
