---
name: video-thumbnail-and-copy
description: Turn a video (file, link or transcript) into brand-kit-driven, high-CTR thumbnails for YouTube, YouTube Shorts, Instagram Reels and LinkedIn, plus matching titles, captions and hashtags. Use for "thumbnail", "cover", "reel cover", "title and caption for this video".
---

# Video → Thumbnail + Title + Caption

One job, end to end: understand the video, find the single most clickable idea in it, design on-brand thumbnails per platform, and write the title/caption that pairs with each thumbnail. The thumbnail and title are designed as ONE unit — they never repeat each other, they complete each other.

## Step 0 — Intake (ask only what is missing, in one question)
- The video: the current project's video, a local file path, or a transcript.
- Platforms: default = all four (YouTube 16:9, Shorts 9:16, IG Reel 9:16, LinkedIn).
- Who appears on camera (for face frames), and the one action the viewer should take.
If nobody answers, assume all four platforms and say so at the top.

## Step 1 — Load the brand kit
Use the brand kit selected in this app first (Brand kits). Otherwise look for `brand-kit.md`, `thumbnail-config.md`, or a `brand/` folder (logo, fonts) next to the video. Write down: primary/accent/background hex colours, heading font + weight, logo file (light and dark), tagline, tone words, words never to use.

## Step 2 — Understand the video
Work in a job folder: `<video-name>-thumbs/`.
```bash
ffprobe -v error -show_entries format=duration -of csv=p=0 in.mp4
ffmpeg -i in.mp4 -vn -ac 1 -ar 16000 audio.wav
ffmpeg -i in.mp4 -vf "select='gt(scene,0.3)'" -vsync vfr frames/scene_%03d.jpg
ffmpeg -i in.mp4 -vf fps=1/3 -q:v 2 frames/t_%04d.jpg
```
- Transcript: use the project's captions / an existing .srt/.vtt if present; else transcribe (whisper or the app's transcription).
- Look at the frames: on-screen visuals, product UI, strong facial expressions, best-lit clean face frames.
- Write `analysis.md`: one-sentence summary, audience, promise, 5–10 quotable lines with timestamps, the strongest result/number/claim, the moment of highest emotion or surprise.

## Step 3 — Find the click idea (most important step)
Generate 6–8 candidate angles from the transcript, each tied to a timestamp:
- Curiosity gap — an outcome without the how
- Number / result — a concrete, true figure
- Contrarian — challenges a belief the audience holds
- Pain / mistake — the error the viewer is making now
- Transformation — before → after
- Stakes / urgency — what they lose by not knowing
Score each 1–5 on: clarity in 1 second, emotional pull, specificity, truthfulness (does the video fully deliver it?), brand fit. Drop anything under 4 on truthfulness. Keep the top 3 angles.

## Step 4 — Design the thumbnails
| Platform | Canvas | Safe area |
|---|---|---|
| YouTube long-form | 1280×720 JPG/PNG, < 2 MB | Avoid bottom-right (timestamp). Must read at 168×94. |
| YouTube Shorts | 1080×1920 | Text + face in the centre; top 15% and bottom 25% are covered by UI. |
| Instagram Reel cover | 1080×1920 | Profile grid shows the centre 3:4 (1080×1440): all text and the face inside it. Avoid bottom 20%. |
| LinkedIn video | Match the video: 1920×1080 or 1080×1920 | Feed may crop vertical to ~4:5; keep it central. Text ≤ 6 words. |

Rules:
- ONE focal point. Face ≥ 35–40% of frame, emotion matching the angle, eyes toward the text or object. Use real frames of the person; never AI-generate their face.
- Text 2–4 words (LinkedIn ≤ 6), heavy brand font, never repeats the title, highest-contrast brand colour pair, outline/shadow on photos.
- Max 3 elements: subject, text, one proof (UI, number, before/after). Logo small, top-left or bottom-left.
- Background: simplified/blurred video frame or brand-colour field; cut the subject out (rembg) where needed.
- 3 concepts per platform, one per angle, visibly different.
Build in HTML/CSS with brand fonts, render to PNG at exact size; keep the source so text stays editable. Name files `<platform>_<angle>_v1.png`.

Check every thumbnail: downscale test (YouTube 168×94, Reels 270×480), safe-zone overlay for 9:16, brand colours/fonts only, and the promise appears in the video (cite the timestamp). Make `contact_sheet.png` of all concepts and look at it.

## Step 5 — Write the copy (paired to each thumbnail)
- YouTube: 3 titles ≤ 60 chars, keyword in first 40 chars, adds what the thumbnail doesn't say. Description: 2-line hook + keyword, chapters from transcript (00:00 first), CTA link, 3 hashtags. 10–15 tags.
- Shorts: title ≤ 40 chars with the hook; 2–3 hashtags incl. #shorts.
- Instagram Reel: line 1 ≤ 125 chars = hook; 3–5 short value lines; one CTA (comment keyword / link in bio / save); natural search keywords; 3–5 hashtags; alt text.
- LinkedIn: first 140–200 chars win "see more"; short lines, one insight, a question that invites comments; link in the first comment, not the body; ≤ 3 hashtags.
- On-screen hook text for the reel's first 1.5 s, matching the cover.

## Step 6 — Recommend and test
Pick a winner per platform with a one-line reason. A/B plan: YouTube Test & Compare with the top 3; rotate the runner-up on IG/LinkedIn re-posts. Decide the metric first (CTR; 3-sec hold + shares; dwell + comments).

## Deliverables (in the job folder)
- `thumbnails/` PNGs + editable sources
- `contact_sheet.png`
- `copy.md` per platform: recommended thumbnail, titles, caption/description, hashtags, first comment, alt text
- `analysis.md` with angles, scores, timestamps

## Never
- Promise what the video doesn't deliver, fake numbers, misleading before/after.
- Copyrighted characters, other brands' logos, celebrity faces.
- Critical text inside UI-covered zones.
