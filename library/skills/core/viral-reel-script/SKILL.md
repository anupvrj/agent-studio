---
name: viral-reel-script
description: "Write a hook-first Instagram Reel script for the user's voice: hook inside 1.5 s, one connected story, pattern interrupts every 3-6 s, payoff, share trigger, word budget for the 1.15x speed-up, and beats.json for the scene and sound stages. Use for the script stage."
---

# Viral reel script

**Read `reel-script-playbook` first: it is the quality bar for every script.** Also use these installed skills when they load: `social-media-skills:hook-writer`, `social-media-skills:reels-script`, and the `format-<type>` skill for the video type in the brief.

## Word budget (final file must be 180 s or less)
The user speaks about 155 words a minute; the voice stage delivers it at 1.15x (about 178 wpm), so the Reel is fast but natural.
- words = target_seconds × 1.15 × 155 / 60
- 60 s ≈ 178 words, 90 s ≈ 267, 150 s ≈ 446, 180 s ≈ 530 (hard cap).
Write within ±5% of the budget. Report the count.

## Structure
1. **Hook (first 1.5 s, under 12 words):** the result, the surprising number, or the question people actually ask. No greeting, no name, no "in this video".
2. **Setup:** why it matters to the viewer, in their words.
3. **Story / proof:** one connected story. Each beat leads into the next ("so", "but", "that's when"). Never read slides.
4. **Pattern interrupt every 3-6 s:** a new visual idea, a number, a question, a twist.
5. **Payoff:** close the open loop from the hook. Make it useful enough to send to someone.
6. **Share trigger + CTA:** "Send this to…" or the format's CTA.
7. Last line loops into the first where possible.

## Voice
Spoken English, contractions, short sentences, no jargon without a 5-word explanation. Light ElevenLabs tags are allowed sparingly (`[warmly]`, `[excited]`). On-screen text is proper English and much shorter than the VO.

## beats.json
```json
[{"id":"b01","intent":"hook","vo_text":"…","on_screen_text":"…","visual_idea":"…","sound_intent":"whoosh in, thump on the number","emotion":"surprise","facts":["F02"],"est_seconds":1.4}]
```
`intent` is one of hook, setup, proof, twist, payoff, cta. 6-14 words of VO per beat is typical.

## script.md
Title, type, target length, word count, angle, the script as the user would read it, then a short "why this hooks" note.

Use the `fact-guard` skill before you finish.
