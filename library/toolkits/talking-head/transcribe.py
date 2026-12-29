"""Transcribe a talking-head video to word-level JSON in Hinglish, written in Latin letters (never Devanagari).

usage: python3 transcribe.py SRC.mp4 WORKDIR [--model medium] [--lang en|hi]
writes WORKDIR/words.json   [{start,end,text,words:[{w,s,e}]}]
       WORKDIR/transcript.md (timestamped lines, for the user to read)

Needs faster-whisper (pip install faster-whisper) and network access to download the model once.
--lang en (default) keeps Hindi words in Roman letters. --lang hi gives better Hindi recognition,
but the output is Devanagari, so it gets transliterated to Latin (pip install indic-transliteration).
"""
import sys, os, json, argparse, re

HINGLISH_PROMPT = ("Haan toh aaj main aapko ek update dena chahta hoon. Sach mein bataun yaar, product banana aasaan nahi hai. "
                   "Humne ChatGPT pe plugin submit kiya tha, aur finally approve ho gaya.")


def to_latin(txt):
    if not re.search(r'[ऀ-ॿ]', txt):
        return txt
    try:
        from indic_transliteration import sanscript
        from indic_transliteration.sanscript import transliterate
        out = transliterate(txt, sanscript.DEVANAGARI, sanscript.ITRANS)
        # soften ITRANS into everyday Hinglish spelling
        for a, b in (('A', 'aa'), ('I', 'ee'), ('U', 'oo'), ('M', 'n'), ('.n', 'n'), ('~N', 'n'), ('N', 'n'), ('Sh', 'sh'), ('R^i', 'ri'), ('.', '')):
            out = out.replace(a, b)
        return out.lower()
    except ImportError:
        return txt


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src'); ap.add_argument('workdir')
    ap.add_argument('--model', default='medium'); ap.add_argument('--lang', default='en')
    a = ap.parse_args()
    os.makedirs(a.workdir, exist_ok=True)
    from faster_whisper import WhisperModel
    model = WhisperModel(a.model, device='auto', compute_type='int8')
    segs, info = model.transcribe(a.src, language=a.lang, word_timestamps=True, vad_filter=True,
                                  initial_prompt=HINGLISH_PROMPT, condition_on_previous_text=False)
    out, lines = [], []
    for s in segs:
        words = [dict(w=to_latin(w.word.strip()), s=round(w.start, 2), e=round(w.end, 2)) for w in (s.words or []) if w.word.strip()]
        text = to_latin(s.text.strip())
        out.append(dict(start=round(s.start, 2), end=round(s.end, 2), text=text, words=words))
        lines.append('| %d:%04.1f–%d:%04.1f | %s |' % (s.start // 60, s.start % 60, s.end // 60, s.end % 60, text))
    json.dump(out, open(os.path.join(a.workdir, 'words.json'), 'w'), indent=1, ensure_ascii=False)
    with open(os.path.join(a.workdir, 'transcript.md'), 'w') as f:
        f.write('# Transcript (Hinglish, Latin letters)\n\n| Time | Line |\n|---|---|\n' + '\n'.join(lines) + '\n')
    print('segments', len(out), '->', a.workdir)


if __name__ == '__main__':
    main()
