"""Step 6: join rendered scenes into the final video.

usage: python3 stitch.py WORKDIR [OUT.mp4]
"""
import sys, os, glob, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from runner import FFMPEG

wd = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(wd, 'final.mp4')
parts = sorted(glob.glob(os.path.join(wd, 'out', 'scene[0-9][0-9].mp4')))
lst = os.path.join(wd, 'out', 'concat.txt')
with open(lst, 'w') as f:
    f.writelines("file '%s'\n" % os.path.abspath(p) for p in parts)
subprocess.run([FFMPEG, '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c:v', 'libx264', '-crf', '18', '-preset', 'medium',
                '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-af', 'aresample=async=1', '-movflags', '+faststart', out], check=True)
print(out, len(parts), 'scenes')
