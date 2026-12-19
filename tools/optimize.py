"""Turn source images into web versions: img/<name>.webp (desktop, max 2400w) and img/<name>-m.webp (mobile, 1200w).
Usage: python3 tools/optimize.py path/to/folder-or-files ...   (file name = slot name, e.g. hero.png, hero-m.png, ads.jpg)
A file named <slot>-m.* is used as the mobile crop of that slot instead of a resize of the desktop file."""
import sys, pathlib
from PIL import Image
OUT = pathlib.Path(__file__).resolve().parent.parent / "img"
files = []
for a in sys.argv[1:]:
    p = pathlib.Path(a)
    files += sorted(x for x in (p.iterdir() if p.is_dir() else [p]) if x.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp"))
def save(im, path, w, q):
    if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(path, "WEBP", quality=q, method=6); print(path.name, im.size, path.stat().st_size // 1024, "KB")
names = {f.stem for f in files}
for f in files:
    im = Image.open(f).convert("RGB"); name = f.stem
    if name.endswith("-m"): save(im, OUT / f"{name}.webp", 1200, 78); continue
    save(im, OUT / f"{name}.webp", 2400, 80)
    if f"{name}-m" not in names: save(im, OUT / f"{name}-m.webp", 1200, 78)
