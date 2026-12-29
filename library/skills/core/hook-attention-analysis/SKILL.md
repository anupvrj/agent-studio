---
name: hook-attention-analysis
description: "Find what grabs and holds attention in a reference reel: the hook in the first 1.5-3 s, retention devices, pattern interrupts, the moments people reacted to most (comments, most-replayed, outlier views), and the copyable hacks. Uses ig-viral and ig-reel. Use after reference-breakdown."
---

# Hook and attention analysis

> **Which yt-dlp to run.** If `.studio/tools/ytdlp/bin/yt-dlp` exists in the suite root, run that file by its full path instead of plain `yt-dlp`, as its own command (no `cd … &&` in front). Homebrew's yt-dlp on this Mac fails with "No module named expat"; the Studio copy runs the same yt-dlp on a working Python.

Goal: explain **why** the reference works, in a form our script writer and editor can reuse without copying it.

## Inputs
`reference/breakdown.md`, `reference/shots.json`, the transcript, the frames in `reference/frames/`, and `reference/source/*.info.json`.

## 1. Did it actually work? (evidence first)
- From info.json: views, likes, comments, shares if present, upload date, followers or channel size.
- Use the installed `ig-viral` idea: rank on the **outlier multiple**, views ÷ that account's own recent median, not raw views. Fetch the account's last 12 posts' views with `yt-dlp --flat-playlist --print "%(id)s %(view_count)s" <profile-or-channel-url>` when it works. Above 3x is a real signal; under 1.5x is a normal day.
- **Where people reacted**:
  - YouTube: the `heatmap` in info.json is the most-replayed curve. List the top 3 peaks with their timestamps.
  - Comments: `yt-dlp --skip-download --write-comments --extractor-args "youtube:max_comments=200,all,100" -o reference/source/ref1` (YouTube). For Instagram, try the same; if it fails, say so. Count comments that quote a line or mention a timestamp; those are the moments that landed.
  - Never log in for the user, and never scrape private data.

## 2. The hook (0-3 s)
Use the hook frames (every frame of the first 3 s) and the transcript:
- First frame: what is on screen before anything moves, and is there text?
- First spoken words and the exact second the promise or tension lands.
- Visual hook vs verbal hook vs text hook vs sound hook. Which came first?
- Name the hook formula with the installed `ig-reel` list (`hooks.json`, 26 formulas) and score our own versions later with its `hookscore.py`.

## 3. Retention and attention hacks
Go shot by shot and list each device with its timestamp: pattern interrupts (cut, zoom, angle change, sound hit), open loops and when they close, curiosity gaps, numbers on screen, face close-ups, captions that highlight one word, b-roll proof shots, speed ramps, silence before a reveal, the re-hook around 40-60% of the length, the payoff and the share or save trigger, and the loop back to the start.

## 4. Write `reference/hooks.md`
1. Evidence table (views, outlier multiple, comments, most-replayed peaks).
2. Hook breakdown, second by second, with the formula name.
3. Attention timeline: one line per device, `mm:ss.s · device · why it works`.
4. **Hacks to reuse**: 5-10 rules written for our video, for example "show the result in frame 1, explain after".
5. **Don't copy**: anything that only works for that creator or would copy their content.
6. Three hook ideas for our topic using the same formulas, each with spoken line, on-screen text and first-frame visual. Score them with `python3 <studio>/.claude/skills/ig-reel/hookscore.py` if it runs.
