"""Decode tool step: take a reference reel apart with tools, no AI.
Download (yt-dlp) -> shots (PySceneDetect, or ffmpeg scene filter) -> one keyframe per shot + 2 fps for the
first 3 s (the hook) -> contact sheet -> audio -> transcript with word times (ElevenLabs Scribe if a key is set,
else local whisper if installed) -> pacing numbers.
STAGE_ARGS: language (default "auto", or an ISO code such as "en", "hi"), stt ("local" = never call ElevenLabs Scribe), threshold, sceneCut, sampleEvery, whisperModel, demucs. One AI call later reads the contact sheet and transcript.
Exit 3 = no reference in this run. Exit 2 = can't do it here (the breakdown agent takes over)."""
import glob, json, os, re, shutil, subprocess, sys, urllib.request, uuid

RUN = os.environ["RUN_DIR"]; STAGE = os.environ["STAGE_DIR"]; ROOT = os.environ["SUITE_ROOT"]
ARGS = json.loads(os.environ.get("STAGE_ARGS") or "{}")
REF = os.path.join(RUN, "reference")
VIDEO_EXT = (".mp4", ".mov", ".webm", ".mkv", ".m4v")

def log(*a): print(*a, flush=True)
def sh(cmd, **kw): return subprocess.run(cmd, capture_output=True, text=True, **kw)
def tool(name):
    local = glob.glob(os.path.join(ROOT, ".studio", "tools", "*", "bin", name))
    return local[0] if local else shutil.which(name)
def write(path, data):
    with open(path, "w") as f: f.write(data if isinstance(data, str) else json.dumps(data, indent=1))
def fallback(why): print(why, file=sys.stderr); sys.exit(2)

for d in ("source", "frames", "audio"): os.makedirs(os.path.join(REF, d), exist_ok=True)

# 1. Sources: files the user attached, else reference links in the brief.
files = sorted(p for p in glob.glob(os.path.join(REF, "source", "*")) if p.lower().endswith(VIDEO_EXT))
if not files:
    brief = open(os.path.join(RUN, "00-brief", "brief.md")).read()
    urls = list(dict.fromkeys(re.findall(r"https?://(?:www\.)?(?:instagram\.com|youtube\.com|youtu\.be|tiktok\.com)/[^\s)\]>\"']+", brief)))
    if not urls:
        write(os.path.join(REF, "breakdown.md"), "No reference video in this run.\n")
        write(os.path.join(STAGE, "handoff.json"), {"status": "skipped", "summary": "No reference video in this run."})
        sys.exit(3)
    ytdlp = tool("yt-dlp")
    if not ytdlp: fallback("yt-dlp is not installed")
    for i, u in enumerate(urls[: ARGS.get("maxRefs", 3)], 1):
        log(f"Downloading reference {i}: {u}")
        r = sh([ytdlp, "-q", "--no-playlist", "-f", "bv*[height<=1920]+ba/b", "--merge-output-format", "mp4", "-o", os.path.join(REF, "source", f"ref{i}.%(ext)s"), u], timeout=300)
        if r.returncode: fallback(f"yt-dlp could not download {u}: {r.stderr.strip()[-300:]}")
    files = sorted(p for p in glob.glob(os.path.join(REF, "source", "ref*")) if p.lower().endswith(VIDEO_EXT))
    if not files: fallback("Download produced no video file")

def probe(p):
    r = sh(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=width,height,r_frame_rate,codec_type", "-of", "json", p])
    j = json.loads(r.stdout or "{}"); v = next((s for s in j.get("streams", []) if s.get("codec_type") == "video"), {})
    num, _, den = (v.get("r_frame_rate") or "30/1").partition("/")
    return {"duration": float(j.get("format", {}).get("duration", 0)), "width": v.get("width"), "height": v.get("height"), "fps": round(float(num) / float(den or 1), 2)}

def shots_of(p, dur):
    try:
        from scenedetect import detect, ContentDetector
        cuts = [getattr(s[0], "seconds", None) or s[0].get_seconds() for s in detect(p, ContentDetector(threshold=ARGS.get("threshold", 27)))]
        how = "PySceneDetect"
    except Exception as e:
        log(f"PySceneDetect unavailable ({type(e).__name__}: {e}); using the ffmpeg scene filter")
        r = sh(["ffmpeg", "-hide_banner", "-i", p, "-vf", f"select='gt(scene,{ARGS.get('sceneCut', 0.2)})',showinfo", "-an", "-f", "null", "-"])
        cuts = [0.0] + [float(x) for x in re.findall(r"pts_time:([0-9.]+)", r.stderr)]
        how = "ffmpeg scene filter"
    cuts = sorted(set(round(c, 3) for c in cuts if c < dur - 0.1)) or [0.0]
    if cuts[0] > 0.05: cuts = [0.0] + cuts
    return [{"n": i + 1, "start": c, "end": round(cuts[i + 1] if i + 1 < len(cuts) else dur, 3)} for i, c in enumerate(cuts)], how

def frame(p, t, out, w=540):
    sh(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{t:.3f}", "-i", p, "-frames:v", "1", "-vf", f"scale={w}:-2", "-q:v", "3", out])

def transcribe(wav):
    key = os.environ.get("ELEVENLABS_API_KEY")
    if not key:  # the Studio vault (encrypted); the Studio also passes the key in the environment
        try: key = subprocess.run(["node", os.path.join(ROOT, "apps", "studio", "server", "lib", "vault.js"), "secret", "elevenlabs"], capture_output=True, text=True, timeout=20).stdout.strip() or None
        except Exception: pass
    try: key = key or json.load(open(os.path.join(ROOT, ".studio", "secrets.json"))).get("elevenlabsApiKey")
    except Exception: pass
    if ARGS.get("stt") == "local": key = None
    if key:
        try:
            b = uuid.uuid4().hex; body = b""
            fields = [("model_id", ARGS.get("sttModel", "scribe_v1")), ("timestamps_granularity", "word")]
            if ARGS.get("language", "auto") not in (None, "", "auto"): fields.append(("language_code", ARGS["language"]))
            for k, v in fields:
                body += f"--{b}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode()
            body += f"--{b}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.wav\"\r\nContent-Type: audio/wav\r\n\r\n".encode() + open(wav, "rb").read() + f"\r\n--{b}--\r\n".encode()
            req = urllib.request.Request("https://api.elevenlabs.io/v1/speech-to-text", data=body, method="POST", headers={"xi-api-key": key, "Content-Type": f"multipart/form-data; boundary={b}"})
            j = json.load(urllib.request.urlopen(req, timeout=180))
            words = [{"w": w["text"], "start": w["start"], "end": w["end"]} for w in j.get("words", []) if w.get("type", "word") == "word"]
            return {"engine": "ElevenLabs Scribe", "language": j.get("language_code"), "text": j.get("text", ""), "words": words}
        except Exception as e:
            log(f"Scribe failed ({e}); trying local whisper")
    try:
        from faster_whisper import WhisperModel
        lang = ARGS.get("language", "auto"); lang = None if not lang or lang == "auto" else lang
        segs, info = WhisperModel(ARGS.get("whisperModel", "small"), compute_type="int8").transcribe(wav, word_timestamps=True, language=lang)
        words = [{"w": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)} for s in segs for w in (s.words or [])]
        return {"engine": "faster-whisper", "language": info.language, "text": " ".join(x["w"] for x in words), "words": words}
    except ImportError as e:
        log(f"faster-whisper is not installed ({e}); continuing without a transcript")
        return {"engine": None, "text": "", "words": [], "note": f"No transcript: faster-whisper not installed ({e}). Add an ElevenLabs key in Settings or pip install faster-whisper."}
    except Exception as e:
        err = f"{type(e).__name__}: {e}"
        log(f"faster-whisper failed: {err}; continuing without a transcript")
        return {"engine": None, "text": "", "words": [], "note": f"No transcript: faster-whisper failed ({err})"}

report = []
for i, p in enumerate(files, 1):
    name = f"ref{i}"; meta = probe(p); fdir = os.path.join(REF, "frames", name); os.makedirs(fdir, exist_ok=True)
    shots, how = shots_of(p, meta["duration"])
    log(f"{name}: {meta['duration']:.1f} s, {len(shots)} shots ({how})")
    for s in shots:
        s["seconds"] = round(s["end"] - s["start"], 3)
        # One frame per shot, plus one every few seconds inside long shots (screen recordings, talking heads).
        step = ARGS.get("sampleEvery", 2.5); times = [s["start"] + min(0.3, s["seconds"] / 2)]
        while times[-1] + step < s["end"] - 0.2: times.append(times[-1] + step)
        s["frames"] = []
        for j, t in enumerate(times):
            rel = os.path.relpath(os.path.join(fdir, f"shot_{s['n']:03d}_{j:02d}.jpg"), RUN)
            frame(p, t, os.path.join(RUN, rel)); s["frames"].append({"at": round(t, 2), "file": rel})
        s["frame"] = s["frames"][0]["file"]
    for k in range(int(min(3, meta["duration"]) * 2)):  # the hook, 2 fps
        frame(p, k / 2, os.path.join(fdir, f"hook_{k:02d}.jpg"))
    nframes = sum(len(s["frames"]) for s in shots); cols = 8; rows = -(-nframes // cols)
    sh(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "1", "-pattern_type", "glob", "-i", os.path.join(fdir, "shot_*.jpg"), "-vf", f"scale=200:-2,tile={cols}x{rows}:padding=6:color=white", "-frames:v", "1", os.path.join(REF, f"contact-{name}.png")])
    sh(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "1", "-pattern_type", "glob", "-i", os.path.join(fdir, "hook_*.jpg"), "-vf", "scale=270:-2,tile=6x1:padding=6:color=white", "-frames:v", "1", os.path.join(REF, f"hook-{name}.png")])
    wav = os.path.join(REF, "audio", f"{name}.wav")
    sh(["ffmpeg", "-y", "-loglevel", "error", "-i", p, "-vn", "-ac", "1", "-ar", "16000", wav])
    if ARGS.get("demucs") and tool("demucs"):
        sh([tool("demucs"), "--two-stems", "vocals", "-o", os.path.join(REF, "audio", "stems"), wav], timeout=900)
    tr = transcribe(wav); write(os.path.join(REF, f"{name}-transcript.json"), tr)
    lens = [s["seconds"] for s in shots]
    pace = {"shots": len(shots), "avg_shot_s": round(sum(lens) / len(lens), 2), "cuts_in_first_3s": sum(1 for s in shots if 0 < s["start"] < 3),
            "words_per_min": round(len(tr["words"]) / meta["duration"] * 60) if tr["words"] and meta["duration"] else None}
    report.append({"name": name, "file": os.path.relpath(p, RUN), **meta, "detector": how, "pace": pace, "transcript": {k: tr.get(k) for k in ("engine", "language", "note")}, "shots": shots})

write(os.path.join(REF, "shots.json"), report)
md = ["# Reference breakdown (measured by tools)", ""]
for r in report:
    md += [f"## {r['name']}: {r['duration']:.1f} s, {r['width']}x{r['height']} @ {r['fps']} fps", "",
           f"- {r['pace']['shots']} shots, average {r['pace']['avg_shot_s']} s, {r['pace']['cuts_in_first_3s']} cuts in the first 3 s, {r['pace']['words_per_min'] or '?'} words a minute",
           f"- Contact sheet: reference/contact-{r['name']}.png · hook frames: reference/hook-{r['name']}.png",
           f"- Transcript: reference/{r['name']}-transcript.json ({r['transcript']['engine'] or 'none'})", "",
           "| Shot | Start | Seconds | Frame |", "| --- | --- | --- | --- |"]
    md += [f"| {s['n']} | {s['start']:.2f} | {s['seconds']:.2f} | {s['frame']} |" for s in r["shots"]] + [""]
write(os.path.join(REF, "breakdown.md"), "\n".join(md))
for f in ("breakdown.md", "shots.json"): shutil.copy(os.path.join(REF, f), os.path.join(STAGE, f))
shutil.copy(os.path.join(REF, "contact-ref1.png"), os.path.join(STAGE, "contact.png")) if os.path.exists(os.path.join(REF, "contact-ref1.png")) else None
write(os.path.join(STAGE, "handoff.json"), {"status": "ok", "summary": "; ".join(f"{r['name']}: {r['duration']:.0f} s, {r['pace']['shots']} shots, transcript {r['transcript']['engine'] or 'none'}" for r in report)})
log("Decode done")
