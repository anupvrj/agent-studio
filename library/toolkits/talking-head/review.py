"""Contact sheet of a rendered video (one thumb per 0.5s) to check a scene before sending it.

usage: python3 review.py VIDEO.mp4 OUT.jpg
"""
import sys, cv2
from PIL import Image, ImageDraw
cap = cv2.VideoCapture(sys.argv[1]); fps = cap.get(cv2.CAP_PROP_FPS) or 25
th, i = [], 0
while True:
    ok, f = cap.read()
    if not ok:
        break
    if i % int(round(fps / 2)) == 0:
        th.append((i / fps, cv2.cvtColor(cv2.resize(f, (216, 384)), cv2.COLOR_BGR2RGB)))
    i += 1
rows = (len(th) + 7) // 8
sheet = Image.new('RGB', (8 * 216, rows * 384), 'white')
for j, (t, im) in enumerate(th):
    p = Image.fromarray(im); d = ImageDraw.Draw(p); d.rectangle([0, 0, 50, 14], fill='black'); d.text((2, 1), '%.1fs' % t, fill='yellow')
    sheet.paste(p, ((j % 8) * 216, (j // 8) * 384))
sheet.save(sys.argv[2], quality=80); print(sys.argv[2])
