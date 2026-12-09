import json
import os
import time
import urllib.parse
import urllib.request
from io import BytesIO
from PIL import Image, ImageOps

OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "client", "public", "images", "veg")
os.makedirs(OUT_DIR, exist_ok=True)

VEGETABLES = [
    ("tomato", "Red ripe tomatoes"),
    ("onion", "Red onions vegetable"),
    ("potato", "Fresh potatoes Solanum tuberosum"),
    ("ladies-finger", "Abelmoschus esculentus okra"),
    ("brinjal", "Eggplant aubergine brinjal"),
    ("carrot", "Fresh orange carrots"),
    ("french-beans", "Green beans Phaseolus vulgaris"),
    ("cabbage", "Green cabbage Brassica oleracea"),
    ("cauliflower", "Fresh white cauliflower"),
    ("drumstick", "Moringa oleifera pods drumstick"),
    ("green-chilli", "Green chili peppers"),
    ("coriander", "Coriandrum sativum leaves"),
    ("curry-leaves", "Murraya koenigii curry leaves"),
    ("ginger", "Fresh ginger root"),
    ("garlic", "Fresh garlic bulbs Allium sativum"),
]

HEADERS = {"User-Agent": "ApnaMandiFresh/1.0 (https://example.com; dev@example.com)"}
MAX_KB = 14.5


def fetch_wikimedia_candidates(query):
    params = urllib.parse.urlencode({
        "action": "query",
        "generator": "search",
        "gsrsearch": f"{query} filetype:bitmap",
        "gsrnamespace": "6",
        "gsrlimit": "6",
        "prop": "imageinfo",
        "iiprop": "url|mime",
        "iiurlwidth": "400",
        "format": "json",
    })
    url = f"https://commons.wikimedia.org/w/api.php?{params}"
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))

    pages = list((data.get("query") or {}).get("pages", {}).values())
    pages.sort(key=lambda p: p.get("index", 999))
    urls = []
    for page in pages:
        info = (page.get("imageinfo") or [{}])[0]
        mime = info.get("mime", "")
        thumb = info.get("thumburl") or info.get("url")
        if thumb and mime in ("image/jpeg", "image/png", "image/webp"):
            urls.append(thumb)
    return urls


def save_compressed_webp(im, out_path):
    im = ImageOps.fit(im, (300, 300), method=Image.Resampling.LANCZOS)
    for q in (75, 65, 55, 45, 35, 25):
        im.save(out_path, "WEBP", quality=q, method=6)
        if os.path.getsize(out_path) <= MAX_KB * 1024:
            break


def main():
    # Clean old unused slugs so images folder stays < 300 KB
    keep = {f"{slug}.webp" for slug, _ in VEGETABLES}
    for fname in os.listdir(OUT_DIR):
        if fname not in keep:
            os.remove(os.path.join(OUT_DIR, fname))

    total_bytes = 0
    for slug, query in VEGETABLES:
        out_path = os.path.join(OUT_DIR, f"{slug}.webp")
        if os.path.exists(out_path) and os.path.getsize(out_path) > 500:
            im = Image.open(out_path).convert("RGB")
            if im.size != (300, 300) or os.path.getsize(out_path) > MAX_KB * 1024:
                save_compressed_webp(im, out_path)
            sz = os.path.getsize(out_path)
            total_bytes += sz
            print(f"OK   {slug}.webp -> {sz / 1024:.1f} KB")
            continue

        try:
            candidates = fetch_wikimedia_candidates(query)
            saved = False
            for img_url in candidates:
                try:
                    time.sleep(0.35)
                    req = urllib.request.Request(img_url, headers=HEADERS)
                    with urllib.request.urlopen(req, timeout=20) as resp:
                        raw = resp.read()
                    im = Image.open(BytesIO(raw)).convert("RGB")
                    save_compressed_webp(im, out_path)
                    sz = os.path.getsize(out_path)
                    total_bytes += sz
                    print(f"OK   {slug}.webp -> {sz / 1024:.1f} KB")
                    saved = True
                    break
                except Exception:
                    continue
            if not saved:
                print(f"ERR  {slug}: all candidates failed")
        except Exception as e:
            print(f"ERR  {slug}: {e}")

    print(f"Total images folder size: {total_bytes / 1024:.1f} KB")


if __name__ == "__main__":
    main()
