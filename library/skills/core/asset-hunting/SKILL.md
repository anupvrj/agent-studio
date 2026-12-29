---
name: asset-hunting
description: "Research and download what the video needs when raw footage is missing or thin: stock photos and footage, real news headlines turned into clipping components, logos, product screenshots and icons, all licence-checked into assets/. Use after the storyboard lists what each scene needs."
---

# Asset hunting

Goal: every scene in the storyboard has real, licensed material, or a HyperFrames component that draws it.

## 1. Make the shopping list
Read the storyboard. For each scene list what it needs: real footage, a photo of a real person or product, a headline or article, a chart, a logo, an icon, or nothing (pure motion graphics). Check `raw-footage/` first: the user's own material always wins.

## 2. Find it, in this order
1. The user's own material: `raw-footage/`, the brand kit (the brand folder your task names, when there is one), product UI (the `product-ui-footage` skill, dummy data only).
2. Free stock: Pexels and Pixabay (photos and video), Unsplash (photos). Use their APIs when `PEXELS_API_KEY` or `PIXABAY_API_KEY` is set; otherwise search their sites with WebFetch and download the file URL with `curl -sL -o assets/<name> <url>`. Prefer vertical or 4K clips you can crop to 9:16.
3. Wikimedia Commons for real people, places and logos; keep the exact licence and attribution.
4. **News clippings**: find the real article (WebSearch, WebFetch), save its headline, outlet, date and URL in `assets/news/<slug>.json`, then build a clipping **component** in `components/` that sets the headline in our own type with the outlet name and date, newspaper-cut style. Never screenshot or copy a paywalled page or the outlet's logo as-is.
5. Nothing real fits: draw it as a HyperFrames component (shapes, charts, icons, kinetic type). Use the installed `animated-infographic`, `chart-animation` and `lower-thirds` skills and the HyperFrames registry (`hyperframes-registry`).
6. AI images only for abstract concepts, never a real named person, and only if the brief allows the spend.

## 3. Record and prepare
- Name files `s<scene>-<what>.<ext>` in `assets/` (photos and footage), `assets/news/` (sources), `assets/icons/`.
- `assets/LICENSES.md`: one line per file with source URL, author, licence and attribution text.
- Trim footage to the needed seconds and crop to 9:16 with ffmpeg; grade to the soft SaaS look (contrast 0.90, lifted blacks, saturation 0.92) unless the style guide says otherwise.
- Write `assets/manifest.json`: scene → files, with duration and crop.

## Rules
- No watermarks, no other creators' videos, no reposted clips, no music from the reference.
- Keep downloads under 1.5 GB per run. Stop with needs_input if a scene needs paid stock.
