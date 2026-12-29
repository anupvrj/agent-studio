#!/bin/zsh
# Download up to N reels from an Instagram channel (or a list of reel links / a folder of videos) and break each
# into frames locally, so agents look at a few contact sheets instead of thousands of images.
# Usage: fetch-channel.sh <channel-url | links.txt | folder> <out-dir> [max-reels=12]
set -u
SRC="$1"; OUT="$2"; MAX="${3:-12}"
ROOT="${0:A:h:h:h:h:h:h}"
YTDLP="$ROOT/.studio/tools/ytdlp/bin/yt-dlp"; [ -x "$YTDLP" ] || YTDLP=yt-dlp
mkdir -p "$OUT/source"
if [ -d "$SRC" ]; then
  i=0; for f in "$SRC"/*.(mp4|mov|m4v|webm)(N); do i=$((i+1)); [ $i -gt $MAX ] && break; cp "$f" "$OUT/source/reel$(printf %02d $i).${f:e}"; done
else
  args=(-f "mp4/best" --write-info-json --playlist-end "$MAX" --no-overwrites -o "$OUT/source/reel%(autonumber)02d.%(ext)s")
  if [ -f "$SRC" ]; then args+=(--batch-file "$SRC"); else args+=("$SRC"); fi
  "$YTDLP" "${args[@]}" >"$OUT/download.log" 2>&1 || "$YTDLP" --cookies-from-browser chrome "${args[@]}" >>"$OUT/download.log" 2>&1
fi
print -r -- "[" > "$OUT/reels.json"; first=1
for v in "$OUT"/source/reel*.(mp4|mov|m4v|webm)(N); do
  id="${v:t:r}"; d="$OUT/reels/$id"; mkdir -p "$d/frames" "$d/cuts"
  dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$v"); fps=$(ffprobe -v error -select_streams v:0 -show_entries stream=r_frame_rate -of csv=p=0 "$v")
  # Every frame of the hook (first 3 s), then 4 fps for the rest: all kept on disk for close study.
  ffmpeg -v error -y -t 3 -i "$v" -vf "scale=360:-2" "$d/frames/hook_%04d.jpg"
  [ "${dur%.*}" -gt 3 ] && ffmpeg -v error -y -ss 3 -i "$v" -vf "fps=4,scale=360:-2" "$d/frames/body_%04d.jpg"
  # One frame per cut (scene change) with its time: this is where transitions and new layouts happen.
  ffmpeg -hide_banner -v info -y -i "$v" -vf "select='gt(scene,0.25)',showinfo,scale=360:-2" -fps_mode vfr "$d/cuts/cut_%03d.jpg" 2>&1 | grep -o 'pts_time:[0-9.]*' | cut -d: -f2 > "$d/cuts/times.txt"
  # Contact sheets the agents actually look at.
  ffmpeg -v error -y -t 3 -i "$v" -vf "fps=8,scale=180:-2,tile=6x4" -frames:v 1 "$d/sheet-hook.jpg"
  ffmpeg -v error -y -i "$v" -vf "fps=1,scale=180:-2,tile=8x8" -frames:v 1 "$d/sheet-1fps.jpg"
  cutfiles=("$d"/cuts/cut_*.jpg(N)); [ ${#cutfiles} -gt 0 ] && ffmpeg -v error -y -pattern_type glob -i "$d/cuts/cut_*.jpg" -vf "scale=180:-2,tile=8x6" -frames:v 1 "$d/sheet-cuts.jpg"
  [ -n "$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$v")" ] && ffmpeg -v error -y -i "$v" -vn -ac 1 -ar 16000 "$d/audio.wav"
  cuts=$(wc -l < "$d/cuts/times.txt" | tr -d ' ')
  info="${v:r}.info.json"; views=null; caption=null; url=null
  [ -f "$info" ] && { views=$(python3 -c "import json,sys;d=json.load(open(sys.argv[1]));print(d.get('view_count') or 'null')" "$info"); url=$(python3 -c "import json,sys;print(json.dumps(json.load(open(sys.argv[1])).get('webpage_url')))" "$info"); caption=$(python3 -c "import json,sys;print(json.dumps((json.load(open(sys.argv[1])).get('description') or '')[:300]))" "$info"); }
  [ $first = 1 ] || print -r -- "," >> "$OUT/reels.json"; first=0
  print -r -- "{\"id\":\"$id\",\"file\":\"$v\",\"url\":$url,\"duration\":${dur:-0},\"fps\":\"$fps\",\"cuts\":$cuts,\"cutsPerMin\":$(python3 -c "print(round($cuts/max(float('${dur:-1}'),1)*60,1))"),\"views\":$views,\"caption\":$caption,\"dir\":\"$d\"}" >> "$OUT/reels.json"
done
print -r -- "]" >> "$OUT/reels.json"
python3 -c "import json,sys;r=json.load(open(sys.argv[1]));print(f'{len(r)} reels ready');[print(x['id'],round(x['duration'],1),'s',x['cuts'],'cuts') for x in r]" "$OUT/reels.json"
