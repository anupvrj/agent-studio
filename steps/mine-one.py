"""Template miner: decode ONE reel into library/mined/SLUG/ with tools, no AI.
python3 steps/mine-one.py SOURCE SLUG      (SOURCE = reel URL or a local video file)

Writes, all private to this Mac (never shipped, never shown in the product):
  library/mined/SLUG/reference/source/ref1.mp4 (+ ref1.info.json)   the source reel
  library/mined/SLUG/reference/...                                   steps/decode.py output: shots.json, frames, contact
                                                                     and hook sheets, transcript (local whisper only,
                                                                     never ElevenLabs), breakdown.md
  library/mined/SLUG/meta.json                                       source, creator, performance numbers
Exit 0 ok, 1 failed."""
import json, os, re, shutil, subprocess, sys, time

ROOT = os.environ.get("SUITE_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if len(sys.argv) < 3: print(__doc__); sys.exit(1)
SRC, SLUG = sys.argv[1], re.sub(r"[^a-z0-9-]", "", sys.argv[2].lower())
OUT = os.path.join(ROOT, "library", "mined", SLUG)
SOURCE = os.path.join(OUT, "reference", "source")
os.makedirs(SOURCE, exist_ok=True)
t0 = time.time()

def die(msg): print(msg, file=sys.stderr); sys.exit(1)

dest = os.path.join(SOURCE, "ref1.mp4")
info_dest = os.path.join(SOURCE, "ref1.info.json")
if not os.path.exists(dest):
    if re.match(r"https?://", SRC):
        ytdlp = shutil.which("yt-dlp") or die("yt-dlp is not installed")
        r = subprocess.run([ytdlp, "-q", "--no-playlist", "--write-info-json", "-f", "bv*[height<=1920]+ba/b", "--merge-output-format", "mp4",
                            "-o", os.path.join(SOURCE, "ref1.%(ext)s"), SRC], capture_output=True, text=True, timeout=300)
        if r.returncode or not os.path.exists(dest): die(f"yt-dlp could not download {SRC}: {r.stderr.strip()[-300:]}")
    else:
        src = os.path.expanduser(SRC)
        if not os.path.isfile(src): die(f"No such file: {SRC}")
        shutil.copy(src, dest)
        side = re.sub(r"\.(mp4|mov|webm|mkv|m4v)$", ".info.json", src, flags=re.I)
        if os.path.exists(side): shutil.copy(side, info_dest)

# Decode with the same tool the pipelines use, writing into the mined folder; transcript stays local.
env = {**os.environ, "SUITE_ROOT": ROOT, "RUN_DIR": OUT, "STAGE_DIR": os.path.join(OUT, "decode"),
       "STAGE_ARGS": json.dumps({"stt": "local", "language": "auto", "whisperModel": "small"})}
os.makedirs(env["STAGE_DIR"], exist_ok=True)
if not os.path.exists(os.path.join(OUT, "reference", "shots.json")):
    r = subprocess.run([sys.executable, os.path.join(ROOT, "steps", "decode.py")], env=env, capture_output=True, text=True, timeout=1200)
    print(r.stdout.strip())
    if r.returncode: die(f"decode.py failed ({r.returncode}): {r.stderr.strip()[-600:]}")

info = {}
try: info = json.load(open(info_dest))
except Exception: pass
shots = json.load(open(os.path.join(OUT, "reference", "shots.json")))[0]
views, likes, comments, followers = (info.get(k) for k in ("view_count", "like_count", "comment_count", "channel_follower_count"))
perf = {"views": views, "likes": likes, "comments": comments, "followers": followers,
        "views_per_follower": round(views / followers, 3) if views and followers else None,
        "engagement_per_view": round(((likes or 0) + (comments or 0)) / views, 4) if views else None,
        "missing": [k for k, v in (("views", views), ("likes", likes), ("comments", comments), ("followers", followers)) if v is None]}
meta = {"slug": SLUG, "key": info.get("id"), "source_url": info.get("webpage_url") or (SRC if re.match(r"https?://", SRC) else None),
        "source_kind": "url" if re.match(r"https?://", SRC) else "file",
        "creator": {"name": info.get("uploader"), "handle": info.get("channel") or info.get("uploader_id"), "platform": info.get("extractor_key") or info.get("extractor")},
        "caption": (info.get("description") or "")[:600], "upload_date": info.get("upload_date"),
        "duration": shots.get("duration"), "size": f"{shots.get('width')}x{shots.get('height')}", "fps": shots.get("fps"),
        "pace": shots.get("pace"), "performance": perf, "decoded_s": round(time.time() - t0, 1)}
json.dump(meta, open(os.path.join(OUT, "meta.json"), "w"), indent=1)
print(f"{SLUG}: {meta['duration']:.1f} s, {shots['pace']['shots']} shots, decoded in {meta['decoded_s']} s")
