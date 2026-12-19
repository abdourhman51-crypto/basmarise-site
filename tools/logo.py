"""Cut the background out of the AI logo and export logo.webp + favicons.
Usage: python3 tools/logo.py path/to/basmarise-logo.jpg
Keys out the (dark, near-uniform) background sampled from the image border with a soft edge,
so the glow of the mark survives as partial transparency. The logo itself is not redrawn."""
import sys
from PIL import Image, ImageFilter, ImageChops
import numpy as np
src = Image.open(sys.argv[1]).convert("RGB")
a = np.asarray(src).astype(np.float32)
border = np.concatenate([a[:8].reshape(-1,3), a[-8:].reshape(-1,3), a[:,:8].reshape(-1,3), a[:,-8:].reshape(-1,3)])
bg = np.median(border, axis=0)
dist = np.linalg.norm(a - bg, axis=2)
lo, hi = 18.0, 70.0                      # below lo = background, above hi = solid logo
alpha = np.clip((dist - lo) / (hi - lo), 0, 1)
# un-premultiply the background colour out of semi-transparent pixels (keeps glow colour clean)
al = np.maximum(alpha[..., None], 1e-3)
rgb = np.clip((a - bg * (1 - al)) / al, 0, 255)
out = Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), "RGBA")
bbox = out.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
out = out.crop(bbox)
pad = int(max(out.size) * 0.04)
canvas = Image.new("RGBA", (out.width + pad*2, out.height + pad*2), (0,0,0,0)); canvas.paste(out, (pad, pad))
w = 720; canvas = canvas.resize((w, round(canvas.height * w / canvas.width)), Image.LANCZOS)
canvas.save("img/logo.webp", "WEBP", quality=92, method=6); canvas.save("img/logo.png")
# favicon = the smile mark only (top part above the wordmark): crop the upper ~60% by alpha rows
A = np.asarray(canvas.getchannel("A")); rows = np.where(A.max(axis=1) > 40)[0]
gaps = np.where(np.diff(rows) > 4)[0]
cut = rows[gaps[0]] + 2 if len(gaps) else int(canvas.height * 0.6)
mark = canvas.crop((0, 0, canvas.width, cut)); mark = mark.crop(mark.getchannel("A").getbbox())
s = max(mark.size); sq = Image.new("RGBA", (s, s), (0,0,0,0)); sq.paste(mark, ((s-mark.width)//2, (s-mark.height)//2))
sq.resize((64,64), Image.LANCZOS).save("img/favicon.png")
bgsq = Image.new("RGBA", (180,180), (11,26,42,255)); m = sq.resize((140,140), Image.LANCZOS); bgsq.alpha_composite(m, (20,20)); bgsq.convert("RGB").save("img/apple-touch-icon.png")
print("logo", canvas.size, "favicon from mark", mark.size)
