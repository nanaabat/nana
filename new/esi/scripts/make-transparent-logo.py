"""Strip black tile from esi mark; emit white (dark UI) + black (light UI) transparent PNGs."""
from __future__ import annotations

from pathlib import Path

from PIL import Image

src = Path(__file__).resolve().parents[1] / "public" / "brand" / "esi-e-iso-bw-icon.png"
out_dir = src.parent
img = Image.open(src).convert("RGBA")
pixels = img.load()
w, h = img.size

out_light = Image.new("RGBA", (w, h), (0, 0, 0, 0))
out_dark = Image.new("RGBA", (w, h), (0, 0, 0, 0))
pl = out_light.load()
pd = out_dark.load()

for y in range(h):
    for x in range(w):
        r, g, b, _a = pixels[x, y]
        # Black tile background
        if r < 28 and g < 28 and b < 28:
            continue
        lum = (r + g + b) / 3.0
        if lum >= 100:
            # Mark faces: white for dark UI, black for light UI
            pl[x, y] = (255, 255, 255, 255)
            pd[x, y] = (0, 0, 0, 255)
        else:
            # Internal edges / anti-alias against the old black tile
            edge = min(255, max(0, int(lum * 2.2)))
            if edge < 12:
                continue
            pl[x, y] = (255, 255, 255, edge)
            pd[x, y] = (0, 0, 0, edge)

light_path = out_dir / "esi-e-iso-transparent-light.png"
dark_path = out_dir / "esi-e-iso-transparent-dark.png"
out_light.save(light_path, optimize=True)
out_dark.save(dark_path, optimize=True)

for path, im in ((light_path, out_light), (dark_path, out_dark)):
    a0 = sum(1 for p in im.getdata() if p[3] == 0)
    a255 = sum(1 for p in im.getdata() if p[3] == 255)
    print(path.name, "a0", a0, "a255", a255)
