from PIL import Image
import numpy as np
import os

out_dir = r"c:\Users\Owner\OneDrive - Harvard University\nana\new\esi\public\product\fashion-merge"
files = [
    "01-collection-dresses.png",
    "02-james-shoes.png",
    "04-complete-looks.png",
]


def strip_bg(path: str) -> None:
    im = Image.open(path).convert("RGBA")
    arr = np.asarray(im).astype(np.float32)
    rgb = arr[..., :3]
    # Sample corners for background color
    h, w = rgb.shape[:2]
    corners = np.stack(
        [
            rgb[0:8, 0:8].reshape(-1, 3).mean(0),
            rgb[0:8, -8:].reshape(-1, 3).mean(0),
            rgb[-8:, 0:8].reshape(-1, 3).mean(0),
            rgb[-8:, -8:].reshape(-1, 3).mean(0),
        ],
        axis=0,
    )
    bg = corners.mean(axis=0)
    # Distance from background in RGB space
    dist = np.linalg.norm(rgb - bg, axis=2)
    # Ink is far from dark bg; keep white strokes
    # Soft threshold: below 18 = fully transparent, above 70 = full ink
    t = (dist - 18.0) / (70.0 - 18.0)
    t = np.clip(t, 0.0, 1.0)
    t = t**0.9
    alpha = (t * 255.0).astype(np.uint8)

    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[..., 0] = 255
    out[..., 1] = 255
    out[..., 2] = 255
    out[..., 3] = alpha

    tmp = path + ".tmp.png"
    Image.fromarray(out).save(tmp, "PNG")
    os.replace(tmp, path)
    nonzero = int((alpha > 0).sum())
    print(f"OK {os.path.basename(path)} size={os.path.getsize(path)} ink_px={nonzero}")


if __name__ == "__main__":
    for name in files:
        path = os.path.join(out_dir, name)
        if not os.path.exists(path):
            print(f"MISSING {name}")
            continue
        strip_bg(path)
    print("DONE")
