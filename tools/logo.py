"""Cut the background out of the AI-generated logo (logo itself is not redrawn).
Usage: python3 tools/logo.py path/to/basmarise-logo.jpg
The dark background has a soft gradient, so a smooth 2D model of it is fitted from the pixels
around the logo and subtracted; the difference becomes alpha, so the glow stays as soft transparency."""
import sys
import numpy as np
from PIL import Image
src = Image.open(sys.argv[1]).convert("RGB")
W, H = src.size
a = np.asarray(src).astype(np.float64)
yy, xx = np.mgrid[0:H, 0:W]
u, v = xx / W, yy / H
# sample background outside the central logo box
box = (u > .25) & (u < .87) & (v > .23) & (v < .79)
mask = ~box
idx = np.flatnonzero(mask.ravel())[::37]
def basis(u, v):
    return np.stack([np.ones_like(u), u, v, u*u, v*v, u*v, u**3, v**3, u*u*v, u*v*v], -1)
B = basis(u.ravel()[idx], v.ravel()[idx])
bg = np.zeros_like(a)
for c in range(3):
    coef, *_ = np.linalg.lstsq(B, a.reshape(-1, 3)[idx, c], rcond=None)
    bg[..., c] = (basis(u, v) @ coef)
diff = a - bg
d = np.sqrt((np.clip(diff, 0, None) ** 2).sum(-1))       # only "brighter than background" counts
lo, hi = 10.0, 95.0
alpha = np.clip((d - lo) / (hi - lo), 0, 1) ** 1.1
alpha[mask & (alpha < .5)] = 0                             # nothing left in the outer margin
al = np.maximum(alpha[..., None], 1e-3)
rgb = np.clip(bg + diff / al, 0, 255)                     # un-mix the background from semi-transparent pixels
rgb = np.where(alpha[..., None] > 0, rgb, 0)
out = Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), "RGBA")
bbox = out.getchannel("A").point(lambda x: 255 if x > 6 else 0).getbbox()
out = out.crop(bbox)
pad = int(max(out.size) * .03)
cv = Image.new("RGBA", (out.width + 2*pad, out.height + 2*pad)); cv.paste(out, (pad, pad))
full = cv.resize((900, round(cv.height * 900 / cv.width)), Image.LANCZOS)

# split mark (tooth + arrow) from wordmark by the empty band of rows between them
A = np.asarray(cv.getchannel("A")).max(axis=1)
rows = np.where(A > 30)[0]
gaps = [(rows[i], rows[i+1]) for i in range(len(rows)-1) if rows[i+1] - rows[i] > 8]
cut = (gaps[-1][0] + gaps[-1][1]) // 2 if gaps else int(cv.height * .7)
mark = cv.crop((0, 0, cv.width, cut)); mark = mark.crop(mark.getchannel("A").point(lambda x: 255 if x > 6 else 0).getbbox())
word = cv.crop((0, cut, cv.width, cv.height)); word = word.crop(word.getchannel("A").point(lambda x: 255 if x > 6 else 0).getbbox())
# header logo: mark + wordmark side by side would redraw the layout, so keep the original stacked lockup
full.save("img/logo.webp", "WEBP", quality=90, method=6)
mark.resize((480, round(mark.height*480/mark.width)), Image.LANCZOS).save("img/logo-mark.webp", "WEBP", quality=90)
s = max(mark.size); sq = Image.new("RGBA", (s, s)); sq.paste(mark, ((s-mark.width)//2, (s-mark.height)//2))
for n in (32, 64): sq.resize((n, n), Image.LANCZOS).save(f"img/favicon-{n}.png")
sq.resize((64, 64), Image.LANCZOS).save("img/favicon.png")
t = Image.new("RGBA", (180, 180), (11, 26, 42, 255)); t.alpha_composite(sq.resize((150, 150), Image.LANCZOS), (15, 15)); t.convert("RGB").save("img/apple-touch-icon.png")
print("lockup", full.size, "mark", mark.size, "word", word.size, "cut", cut, "gaps", gaps[-3:])
