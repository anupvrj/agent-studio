---
name: youtube-transcript
description: "Get the transcript and key facts of a YouTube video without downloading the video: yt-dlp subtitles first, ElevenLabs Scribe on the audio only if there are no captions. Use when the goal is a YouTube link."
---

# YouTube transcript

> **Which yt-dlp to run.** If `.studio/tools/ytdlp/bin/yt-dlp` exists in the suite root, run that file by its full path instead of plain `yt-dlp`, as its own command (no `cd … &&` in front). Homebrew's yt-dlp on this Mac fails with "No module named expat"; the Studio copy runs the same yt-dlp on a working Python.

1. Read the title, channel, date and length:
   `yt-dlp --skip-download --print "%(title)s|%(channel)s|%(upload_date)s|%(duration)s" "<url>"`
2. Pull subtitles (manual first, then auto), English or Hindi:
   `yt-dlp --skip-download --write-subs --write-auto-subs --sub-langs "en.*,hi.*" --sub-format vtt -o "<stage>/yt/%(id)s.%(ext)s" "<url>"`
3. Clean the VTT into plain text with timestamps every ~30 s: drop the cue numbers, the duplicate rolling lines auto-captions repeat, and tags like `<c>`. Save `transcript.md`.
4. No captions at all: download audio only (`yt-dlp -x --audio-format mp3 -o "<stage>/yt/audio.%(ext)s" "<url>"`) and transcribe it with the ElevenLabs connector's `creative_transcribe_audio` (Scribe). This spends credits; note it in `spend.json`.
5. Hindi or Hinglish speech is written in Latin letters, never Devanagari.
6. Hand the transcript to `research-and-verify`; every claim in it still needs checking.

Never re-upload or reuse the creator's video or audio in our edit. We take facts, not footage.
