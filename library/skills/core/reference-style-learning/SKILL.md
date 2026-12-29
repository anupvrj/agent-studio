---
name: reference-style-learning
description: "Learn a reusable visual style from a viral reference video: measure cuts and shot lengths, sample frames, extract palette, type, caption, transition and sound patterns, and write a style skill draft for the user to approve. Use for the Reference Lab."
---

# Reference style learning

> **Which yt-dlp to run.** If `.studio/tools/ytdlp/bin/yt-dlp` exists in the suite root, run that file by its full path instead of plain `yt-dlp`, as its own command (no `cd … &&` in front). Homebrew's yt-dlp on this Mac fails with "No module named expat"; the Studio copy runs the same yt-dlp on a working Python.

1. Fetch the reference with yt-dlp into the stage folder (the user provides the link). Keep the URL with the result.
2. Measure with the `video-link-intake` skill (HyperFrames `measure cuts`, `measure frames`, `measure ink`, `transcribe`): shot boundaries, average shot length, number of cuts with an SFX, caption style, fonts, palette (sample frames and pick 5-7 colours), transitions, face-on-screen share, music mood.
3. Contact sheets of keyframes in `sheets/`.
4. Write `style.md`: what makes it work, measured numbers, palette, type, caption, transitions, sound rules, and a trigger table in the same shape as `<studio>/library/toolkits/talking-head/TEMPLATES.md`.
5. Draft a skill `style-<name>/SKILL.md` in the stage folder (not in the library). The user reviews it; only the user moves it into `library/skills/learned/`.
6. Learn the style, never copy the video: no reuse of its footage, audio, logos or exact text.
