#!/usr/bin/env python3
"""별사냥꾼 캐릭터 그림을 내 컴퓨터의 ComfyUI로 한 번에 뽑는다.

  1. ComfyUI를 켠다.
  2. (배경 지우기용, 한 번만) python -m pip install "rembg[cpu]" pillow
  3. python comfy_art.py --only ria      리아만 먼저 뽑아 화풍을 확인한다
  4. python comfy_art.py                 나머지를 모두 뽑는다

이미 있는 그림은 건너뛴다. 다시 뽑으려면 --force, 다른 그림이 나오게 하려면 --seed 숫자.
저장소 안에서 실행하면 src/assets/art/ 에, 파일만 따로 받아 실행하면 옆의 art/ 폴더에 저장한다.
"""
import argparse, io, json, random, sys, time, uuid, zipfile
from pathlib import Path
from urllib import error, parse, request

STYLE = ("masterpiece, best quality, anime game character portrait, upper body, three-quarter view, "
         "solo, looking at viewer, clean cel shading, sharp lineart, vivid colors, simple white background")
NEGATIVE = ("lowres, worst quality, bad anatomy, bad hands, extra fingers, text, watermark, signature, "
            "complex background, multiple views, cropped head")

HEROES = {
    "ria": "1girl, wind archer, mint green hair, high ponytail, side locks, ahoge, amber eyes, cropped white hooded jacket with mint trim, navy sleeveless top, holding bow",
    "nova": "1girl, star mage, long lavender hair, violet eyes, large dark purple witch hat with gold star, dark purple dress, cape, pink ribbon",
    "kai": "1boy, storm spearman, spiky blue hair, blue eyes, white silver armor, red scarf, dark navy coat, holding spear",
    "rex": "1boy, gunslinger, swept silver hair, tan skin, amber eyes, goggles on head, dark red coat, orange scarf, fang",
    "mira": "1girl, spirit summoner, pink hair, twin buns, twintails, pink eyes, white and teal dress, flower hair ornament",
    "luna": "1girl, moon hunter, very long silver hair, hime cut, golden eyes, silver cat ears, dark navy dress with gold trim, cape",
}
BOSSES = {
    "golem": "no humans, giant stone golem covered in green moss, brown horns, glowing yellow eyes, glowing core",
    "raider": "1boy, bandit king, wild orange hair, small gold crown, fur collar, red cape, holding twin axes",
    "starknight": "dark knight, closed helmet with horns, glowing pink eyes, deep purple armor, great sword",
    "queen": "1girl, crystal queen, long pale lilac hair, purple eyes, crystal crown, elegant purple gown, crystal wings",
    "titan": "no humans, colossal lava golem, orange horns, molten cracks, glowing fiery core",
    "sovereign": "1boy, star emperor, very long white gold hair, golden eyes, gold armor, halo, golden light wings",
}
OTHERS = {"byeol": "no humans, cute yellow star mascot character, big blue eyes, blush, glowing, full body"}

MOOD = {
    "ria": "cheerful smile", "nova": "confident smile", "kai": "serious, calm", "rex": "grin",
    "mira": "cat smile", "luna": "calm, quiet", "raider": "fanged grin", "queen": "cold smile",
    "sovereign": "arrogant", "byeol": "happy smile",
}
ANGRY = "angry, shouting, determined eyes, dynamic pose"
HAPPY = "happy, closed eyes, open mouth smile"


def jobs():
    """(파일 이름, 캐릭터, 프롬프트)"""
    for name, look in {**HEROES, **BOSSES, **OTHERS}.items():
        yield name, name, ", ".join(x for x in (STYLE, look, MOOD.get(name, "")) if x)
        if name in HEROES or name in BOSSES:
            yield f"{name}-angry", name, f"{STYLE}, {look}, {ANGRY}"
        if name in HEROES:
            yield f"{name}-happy", name, f"{STYLE}, {look}, {HAPPY}"


class Comfy:
    def __init__(self, url):
        self.client = uuid.uuid4().hex
        tries = [url] if url else ["http://127.0.0.1:8188", "http://127.0.0.1:8000"]
        for u in tries:
            self.url = u.rstrip("/")
            try:
                self.get("/system_stats")
                return
            except (error.URLError, OSError, ValueError):
                pass
        sys.exit(f"ComfyUI에 연결할 수 없어요 ({', '.join(tries)}). ComfyUI를 켠 뒤 다시 실행하거나 --url 로 주소를 알려 주세요.")

    def get(self, path, raw=False):
        with request.urlopen(self.url + path, timeout=60) as r:
            data = r.read()
        return data if raw else json.loads(data)

    def checkpoints(self):
        info = self.get("/object_info/CheckpointLoaderSimple")
        spec = info["CheckpointLoaderSimple"]["input"]["required"]["ckpt_name"]
        return spec[0] if isinstance(spec[0], list) else spec[1]["options"]

    def run(self, graph):
        body = json.dumps({"prompt": graph, "client_id": self.client}).encode()
        try:
            req = request.Request(self.url + "/prompt", body, {"Content-Type": "application/json"})
            with request.urlopen(req, timeout=60) as r:
                pid = json.load(r)["prompt_id"]
        except error.HTTPError as e:
            sys.exit("ComfyUI가 작업을 거절했어요:\n" + e.read().decode(errors="replace")[:2000])
        start = time.time()
        while time.time() - start < 1800:
            done = self.get(f"/history/{pid}").get(pid)
            if done:
                if done.get("status", {}).get("status_str") == "error":
                    sys.exit("생성 중 오류:\n" + json.dumps(done["status"], ensure_ascii=False)[:2000])
                for out in done["outputs"].values():
                    for img in out.get("images", []):
                        return self.get("/view?" + parse.urlencode(img), raw=True)
                sys.exit("결과에 그림이 없어요. 워크플로에 SaveImage 노드가 있는지 확인해 주세요.")
            time.sleep(1)
        sys.exit("30분이 지나도 끝나지 않아 멈췄어요.")


def default_graph(ckpt, positive, seed, a):
    return {
        "4": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": ckpt}},
        "6": {"class_type": "CLIPTextEncode", "inputs": {"text": positive, "clip": ["4", 1]}},
        "7": {"class_type": "CLIPTextEncode", "inputs": {"text": NEGATIVE, "clip": ["4", 1]}},
        "5": {"class_type": "EmptyLatentImage", "inputs": {"width": a.size, "height": a.size, "batch_size": 1}},
        "3": {"class_type": "KSampler", "inputs": {"model": ["4", 0], "positive": ["6", 0], "negative": ["7", 0], "latent_image": ["5", 0],
              "seed": seed, "steps": a.steps, "cfg": a.cfg, "sampler_name": "euler_ancestral", "scheduler": "normal", "denoise": 1.0}},
        "8": {"class_type": "VAEDecode", "inputs": {"samples": ["3", 0], "vae": ["4", 2]}},
        "9": {"class_type": "SaveImage", "inputs": {"images": ["8", 0], "filename_prefix": "starhunter/art"}},
    }


def custom_graph(path, positive, seed):
    """API 형식으로 저장한 워크플로의 "{positive}", "{negative}", "{seed}" 자리를 채운다."""
    text = Path(path).read_text(encoding="utf-8")
    if "{positive}" not in text:
        sys.exit('워크플로의 긍정 프롬프트 칸에 {positive} 라고 적고 "Export (API)"로 다시 저장해 주세요.')
    text = text.replace("{positive}", json.dumps(positive)[1:-1]).replace("{negative}", json.dumps(NEGATIVE)[1:-1])
    text = text.replace('"{seed}"', str(seed))
    graph = json.loads(text)
    for node in graph.values():  # {seed}를 적지 않았으면 시드 칸을 직접 바꾼다
        for key in ("seed", "noise_seed"):
            if isinstance(node.get("inputs", {}).get(key), int):
                node["inputs"][key] = seed
    return graph


def cutter():
    try:
        from PIL import Image
        from rembg import new_session, remove
    except ImportError:
        return None
    session = new_session("isnet-anime")

    def cut(data):
        img = remove(Image.open(io.BytesIO(data)).convert("RGB"), session=session)
        img.thumbnail((768, 768))
        out = io.BytesIO()
        img.save(out, "WEBP", quality=86, method=6)
        return out.getvalue()
    return cut


def main():
    sys.stdout.reconfigure(errors="replace")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", help="ComfyUI 주소 (기본: 8188, 8000 포트를 차례로 시도)")
    ap.add_argument("--ckpt", help="체크포인트 파일 이름 (일부만 적어도 됨)")
    ap.add_argument("--workflow", help="직접 만든 워크플로 (API 형식 JSON). Flux처럼 기본 구성이 안 맞는 모델용")
    ap.add_argument("--only", help="뽑을 캐릭터, 쉼표로 구분 (예: ria,golem)")
    ap.add_argument("--seed", type=int, help="기준 시드 (같은 값이면 같은 그림)")
    ap.add_argument("--steps", type=int, default=28)
    ap.add_argument("--cfg", type=float, default=5.5)
    ap.add_argument("--size", type=int, default=1024)
    ap.add_argument("--force", action="store_true", help="이미 있는 그림도 다시 뽑기")
    a = ap.parse_args()

    here = Path(__file__).resolve().parent
    repo_art = here.parent / "src" / "assets" / "art"
    art = repo_art if repo_art.is_dir() else here / "art"
    cut = cutter()
    out_dir = art if cut else here / "art_raw"
    out_dir.mkdir(parents=True, exist_ok=True)

    todo = list(jobs())
    if a.only:
        want = {x.strip() for x in a.only.split(",")}
        unknown = want - {c for _, c, _ in todo}
        if unknown:
            sys.exit(f"모르는 이름: {', '.join(sorted(unknown))}")
        todo = [j for j in todo if j[1] in want]

    comfy = Comfy(a.url)
    ckpt = None
    if not a.workflow:
        names = comfy.checkpoints()
        if not names:
            sys.exit("ComfyUI에 체크포인트가 없어요. 애니 SDXL 모델을 models/checkpoints 에 넣어 주세요.")
        if a.ckpt:
            found = [n for n in names if a.ckpt.lower() in n.lower()]
        else:
            likes = ("illustrious", "noob", "animagine", "anime", "pony")
            found = [n for like in likes for n in names if like in n.lower()]
        if not found:
            sys.exit("어떤 체크포인트를 쓸지 --ckpt 로 골라 주세요:\n  " + "\n  ".join(names))
        ckpt = found[0]
        print("체크포인트:", ckpt)
    if not cut:
        print("rembg가 없어 배경을 지우지 못해요. 원본을 art_raw/ 에 저장해요.\n  python -m pip install \"rembg[cpu]\" pillow")

    base = a.seed if a.seed is not None else 20260101
    ext = "webp" if cut else "png"
    for i, (name, char, prompt) in enumerate(todo, 1):
        path = out_dir / f"{name}.{ext}"
        if path.exists() and not a.force:
            print(f"[{i}/{len(todo)}] {name}: 있어서 건너뜀")
            continue
        # one seed per character, so its expressions stay close to each other
        seed = random.Random(f"{base}:{char}").randrange(2**32)
        print(f"[{i}/{len(todo)}] {name} 만드는 중...", flush=True)
        graph = custom_graph(a.workflow, prompt, seed) if a.workflow else default_graph(ckpt, prompt, seed, a)
        data = comfy.run(graph)
        path.write_bytes(cut(data) if cut else data)

    files = sorted(p for p in out_dir.iterdir() if p.suffix in (".png", ".webp", ".jpg"))
    bundle = here / (out_dir.name + ".zip")
    with zipfile.ZipFile(bundle, "w") as z:
        for p in files:
            z.write(p, p.name)
    print(f"\n끝났어요. 그림 {len(files)}장: {out_dir}\n묶음 파일: {bundle}")


if __name__ == "__main__":
    main()
