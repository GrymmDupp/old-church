#!/usr/bin/env python3
"""Convert the 11 Sanctuary paintings to optimized WebP for the app.

Source: /workspace/purple-door-codex/sanctuary_art/ (top-level PNGs + manifest.json only).
Output: public/community/sanctuary/<name>.webp and art-manifest.json (alt text + content hash).

Rerunnable: run again whenever a painting is replaced under the same filename.
The content hash is appended as ?v=<hash> so browsers fetch the new image.
The source folder is only read, never modified.
"""
import hashlib
import json
import os
import sys

from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else "/workspace/purple-door-codex/sanctuary_art"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "community", "sanctuary")

FILES = [
    "old-church-overview.png",
    "green-witch-overview.png",
    "hearth-witch-overview.png",
    "station-bookshelves.png",
    "station-altar.png",
    "station-hearth.png",
    "station-listening.png",
    "window-winter.png",
    "window-spring.png",
    "window-summer.png",
    "window-autumn.png",
]


def main():
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(SRC, "manifest.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    by_file = {img["file"]: img for img in manifest.get("images", [])}
    out = {"aspect": "9:16", "width": 720, "height": 1280, "images": {}}
    for name in FILES:
        src = os.path.join(SRC, name)
        with open(src, "rb") as f:
            digest = hashlib.sha1(f.read()).hexdigest()[:10]
        im = Image.open(src).convert("RGB")
        if im.size != (720, 1280):
            print(f"note: {name} is {im.size}, expected 720x1280")
        base = name[:-4]
        dst = os.path.join(OUT, base + ".webp")
        im.save(dst, "WEBP", quality=80, method=6)
        meta = by_file.get(name, {})
        out["images"][base] = {
            "src": f"/community/sanctuary/{base}.webp",
            "key": meta.get("key", base),
            "alt": meta.get("alt", ""),
            "v": digest,
            "bytes": os.path.getsize(dst),
        }
        print(f"{name} -> {base}.webp  {os.path.getsize(dst)//1024} KB  v={digest}")
    with open(os.path.join(OUT, "art-manifest.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, indent=2, ensure_ascii=False)
        f.write("\n")


if __name__ == "__main__":
    main()
