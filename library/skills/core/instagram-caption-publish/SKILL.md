---
name: instagram-caption-publish
description: Write the Instagram Reel caption (searchable first line, 3-5 hashtags), first comment and per-channel variants, and prepare a Zoho Social plan for the user to approve. Never posts. Use for the publish stage.
---

# Caption and publish plan

Also use the installed skills `social-media-skills:caption-writer`, `social-media-skills:instagram-seo` and `zoho-social-schedule`.

## Caption
- First line: keyword-rich and searchable, says what the viewer gets (not hashtags, not "watch till the end").
- 2-4 short lines of value, then the share trigger and CTA.
- 3-5 relevant hashtags only, at the end.
- Facts match the video and `facts.json`.

## Channels
- Instagram Reel (default). YouTube Short title ending in `#Shorts` and LinkedIn variant only if the brief asks.
- First comment with the link where the channel supports it. UTM per channel: `?utm_source=<channel>&utm_medium=social&utm_campaign=<slug>`.

## Outputs
- `caption.md`: each channel's text, first comment, chosen cover, suggested time (default 11:00 AM IST).
- `zoho.json`: `{"status":"draft","video":"08-exports/<slug>-final.mp4","cover":"08-exports/cover.jpg","channels":[{"name":"instagram","type":"reel","text":"…","first_comment":"…","schedule":"2026-12-21T11:00:00+05:30"}]}`

## Never
Do not post or schedule anything. Publishing is not reversible. The user approves the draft and schedules it from an interactive session with the `zoho-social-schedule` skill.
