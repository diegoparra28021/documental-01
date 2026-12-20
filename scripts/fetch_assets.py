import os, subprocess, requests
from PIL import Image
from io import BytesIO

os.makedirs("assets_pool/images", exist_ok=True)
os.makedirs("assets_pool/videos", exist_ok=True)
HDR = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) DocumentaryBot/1.0"}
BAD = ["alamy", "getty", "shutterstock", "istock", "dreamstime", "123rf", "depositphotos", "vecteezy"]
IMG_Q = ["Black Death", "Danse Macabre", "Plague of Florence", "Siege of Caffa", "Flagellants", "Toggenburg Bible", "Triumph of Death", "Yersinia pestis", "Medieval ship", "Bubonic plague"]
VID_Q = ["Yersinia pestis", "Black Death", "Bubonic plague", "Medieval manuscript", "Sailing ship"]
img_n, vid_n, seen = 0, 0, set()
for q in IMG_Q:
    p = {"action":"query","format":"json","generator":"search","gsrsearch":f"filetype:bitmap {q}","gsrnamespace":6,"gsrlimit":8,"prop":"imageinfo","iiprop":"url|size"}
    try:
        pages = requests.get("https://commons.wikimedia.org/w/api.php", params=p, headers=HDR, timeout=15).json().get("query",{}).get("pages",{})
    except Exception: continue
    for pg in pages.values():
        u = pg.get("imageinfo",[{}])[0].get("url","")
        if not u or u in seen or any(b in u.lower() for b in BAD): continue
        seen.add(u)
        try:
            d = requests.get(u, headers=HDR, timeout=20).content
            if len(d) < 102400: continue
            im = Image.open(BytesIO(d))
            w, h = im.size
            if w < 1000 or h < 600: continue
            out = f"assets_pool/images/img_{img_n:02d}_{w}x{h}.jpg"
            im.convert("RGB").save(out, quality=92)
            print(f"[IMG OK] {out}")
            img_n += 1
        except Exception: pass
for q in VID_Q:
    p = {"action":"query","format":"json","generator":"search","gsrsearch":f"filetype:video {q}","gsrnamespace":6,"gsrlimit":5,"prop":"imageinfo","iiprop":"url|size"}
    try:
        pages = requests.get("https://commons.wikimedia.org/w/api.php", params=p, headers=HDR, timeout=15).json().get("query",{}).get("pages",{})
    except Exception: pages = {}
    for pg in pages.values():
        u = pg.get("imageinfo",[{}])[0].get("url","")
        if not u or u in seen or any(b in u.lower() for b in BAD): continue
        seen.add(u)
        raw, mp4 = f"assets_pool/videos/raw_{vid_n:02d}.webm", f"assets_pool/videos/vid_{vid_n:02d}.mp4"
        try:
            with requests.get(u, headers=HDR, stream=True, timeout=30) as r:
                with open(raw, "wb") as f:
                    for ch in r.iter_content(65536): f.write(ch)
            if os.path.getsize(raw) < 250000: os.remove(raw); continue
            subprocess.run(["ffmpeg","-y","-i",raw,"-t","15","-vf","scale=1280:-2","-c:v","libx264","-preset","fast","-crf","23","-an","-pix_fmt","yuv420p",mp4], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
            os.remove(raw)
            print(f"[VID OK] {mp4}")
            vid_n += 1
        except Exception:
            if os.path.exists(raw): os.remove(raw)
print(f"TOTAL -> Imágenes: {img_n} | Videos MP4: {vid_n}")
