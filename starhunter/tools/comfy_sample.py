#!/usr/bin/env python3
"""리아 샘플 만들기: 전신 그림(로컬 이미지 모델) → 3D 모델(ComfyUI의 TRELLIS.2) → 게임용 ria.glb

준비
  1. comfy_art.py 와 같은 폴더에 둔다.
  2. ComfyUI를 최신 버전으로 올리고 켠다.
  3. python -m pip install "rembg[cpu]" pillow
  4. python comfy_sample.py
     모델 파일이 없으면 어디에 무엇을 받아 넣을지 알려 준다.

직접 그린(받은) 전신 그림으로 만들려면:  python comfy_sample.py --image 그림.png

결과는 sample/ 폴더와 sample.zip 에 생긴다. sample.zip 을 보내 주면 방향과 색을 맞춰 게임에 넣는다.

Hunyuan3D는 라이선스가 한국에서의 사용을 허용하지 않아서 쓰지 않는다. TRELLIS.2는 MIT 라이선스다.
"""
import argparse, io, random, sys, time, uuid, zipfile
from pathlib import Path
from urllib import parse, request
from types import SimpleNamespace

import comfy_art as art

NAME = "ria"
BODY = ("masterpiece, best quality, anime, chibi, 3 heads tall, full body, standing, straight pose, "
        "arms slightly away from the body, legs apart, front view, looking at viewer, "
        "1girl, mint green hair, high ponytail, ahoge, amber eyes, cropped white hooded jacket with mint trim, "
        "navy top, navy shorts, brown boots, brown belt, no weapon, clean cel shading, simple white background")

HF = "https://huggingface.co/Comfy-Org/"
MODELS = [  # (불러오는 노드, 입력 이름, 파일 이름, ComfyUI/models 아래 폴더, 받는 곳)
    ("UNETLoader", "unet_name", "trellis_2_int8_convrot.safetensors", "diffusion_models", HF + "TRELLIS.2"),
    ("VAELoader", "vae_name", "trellis_2_shape_vae_bf16.safetensors", "vae", HF + "Pixal3D"),
    ("VAELoader", "vae_name", "trellis_2_texture_vae_bf16.safetensors", "vae", HF + "Pixal3D"),
    ("CLIPVisionLoader", "clip_name", "dino_v3_L_naf_fp32.safetensors", "clip_vision", HF + "Pixal3D"),
]


def solid_cut(raw, cut):
    """배경을 지운다. 전용 도구의 결과가 이상하면(거의 다 지웠거나 안 지웠으면) 흰 배경만 걷어 낸다."""
    from PIL import Image, ImageDraw
    img = Image.open(io.BytesIO(cut(raw))).convert("RGBA")
    alpha = img.getchannel("A").point(lambda a: 255 if a > 128 else 0)
    if 0.08 < sum(alpha.histogram()[255:]) / (img.width * img.height) < 0.85:
        img.putalpha(alpha)
        return img
    print("  배경 제거 결과가 이상해서 흰 배경만 지워요")
    img = Image.open(io.BytesIO(raw)).convert("RGB")
    key = (255, 0, 255)
    for corner in ((0, 0), (img.width - 1, 0), (0, img.height - 1), (img.width - 1, img.height - 1)):
        if sum(img.getpixel(corner)) > 690:
            ImageDraw.floodfill(img, corner, key, thresh=12)  # 흰 옷은 남기도록 좁게
    out = img.convert("RGBA")
    pixels = out.load()
    for y in range(out.height):
        for x in range(out.width):
            if pixels[x, y][:3] == key:
                pixels[x, y] = (0, 0, 0, 0)
    return out


class Comfy(art.Comfy):
    def options(self, node, key):
        spec = self.get(f"/object_info/{node}").get(node, {}).get("input", {}).get("required", {}).get(key)
        if not spec:
            return []
        return spec[0] if isinstance(spec[0], list) else spec[1].get("options", [])

    def upload(self, name, data):
        edge = uuid.uuid4().hex
        body = (f'--{edge}\r\nContent-Disposition: form-data; name="image"; filename="{name}"\r\n'
                "Content-Type: image/png\r\n\r\n").encode() + data
        body += f'\r\n--{edge}\r\nContent-Disposition: form-data; name="overwrite"\r\n\r\ntrue\r\n--{edge}--\r\n'.encode()
        req = request.Request(self.url + "/upload/image", body, {"Content-Type": f"multipart/form-data; boundary={edge}"})
        with request.urlopen(req, timeout=60) as r:
            return art.json.load(r)["name"]

    def run_mesh(self, graph):
        body = art.json.dumps({"prompt": graph, "client_id": self.client}).encode()
        try:
            with request.urlopen(request.Request(self.url + "/prompt", body, {"Content-Type": "application/json"}), timeout=60) as r:
                pid = art.json.load(r)["prompt_id"]
        except art.error.HTTPError as e:
            sys.exit("ComfyUI가 3D 작업을 거절했어요. ComfyUI를 최신 버전으로 올려 보세요.\n" + e.read().decode(errors="replace")[:2000])
        start = time.time()
        while time.time() - start < 3600:
            done = self.get(f"/history/{pid}").get(pid)
            if done:
                if done.get("status", {}).get("status_str") == "error":
                    sys.exit("3D 생성 중 오류 (메모리가 부족하면 --detail 512):\n"
                             + art.json.dumps(done["status"], ensure_ascii=False)[-2000:])
                for out in done["outputs"].values():
                    for items in out.values():
                        for f in items if isinstance(items, list) else []:
                            if isinstance(f, dict) and str(f.get("filename", "")).endswith(".glb"):
                                return self.get("/view?" + parse.urlencode(f), raw=True)
                sys.exit("결과에 .glb 가 없어요: " + art.json.dumps(done["outputs"])[:500])
            time.sleep(2)
        sys.exit("1시간이 지나도 끝나지 않아 멈췄어요.")


def mesh_graph(image, seed, detail, faces):
    """ComfyUI 공식 예제(Pixal3D & TRELLIS.2)의 TRELLIS.2 경로를 게임용 크기로 줄인 것."""
    def node(kind, **inputs):
        return {"class_type": kind, "inputs": inputs}

    def sample(model, stage, seed, steps, cfg, scheduler="normal"):
        return node("KSampler", model=[model, 0], positive=[stage, 0], negative=[stage, 1],
                    latent_image=["14", 0] if stage == "13" else [stage, 2],
                    seed=seed, steps=steps, cfg=cfg, sampler_name="euler", scheduler=scheduler, denoise=1.0)

    return {
        "1": node("LoadImage", image=image),
        "2": node("InvertMask", mask=["1", 1]),
        "3": node("ImageCropToMask", images=["1", 0], masks=["2", 0], width=1024, height=1024,
                  pad_factor=1.1, grow_mask=0, background="#000000"),
        "4": node("UNETLoader", unet_name=MODELS[0][2], weight_dtype="default"),
        "5": node("CFGOverride", model=["4", 0], cfg=1.0, start_percent=0.667, end_percent=1.0),
        "6": node("RescaleCFG", model=["5", 0], multiplier=0.7),
        "7": node("ModelSamplingSD3", model=["6", 0], shift=5.0),
        "8": node("CFGOverride", model=["4", 0], cfg=1.0, start_percent=0.769, end_percent=1.0),
        "9": node("RescaleCFG", model=["8", 0], multiplier=0.5),
        "10": node("CLIPVisionLoader", clip_name=MODELS[3][2]),
        "11": node("VAELoader", vae_name=MODELS[1][2]),
        "12": node("VAELoader", vae_name=MODELS[2][2]),
        "13": node("Trellis2Conditioning", clip_vision_model=["10", 0], image=["3", 0]),
        "14": node("EmptyTrellis2LatentStructure", batch_size=1),
        "15": sample("7", "13", seed, 12, 7.5),
        "16": node("VaeDecodeStructureTrellis2", samples=["15", 0], vae=["11", 0], resolution="32"),
        "17": node("Trellis2ShapeStage", positive=["13", 0], negative=["13", 1], voxel=["16", 0]),
        "18": sample("9", "17", seed + 1, 20, 7.5),
        "19": node("Trellis2UpsampleStage", positive=["17", 0], negative=["17", 1], shape_latent=["18", 0],
                   vae=["11", 0], target_resolution=detail),
        "20": sample("9", "19", seed + 2, 12, 7.5, "simple"),
        "21": node("VaeDecodeShapeTrellis", samples=["20", 0], vae=["11", 0]),
        "22": node("Trellis2TextureStage", positive=["19", 0], negative=["19", 1], shape_latent=["20", 0]),
        "23": sample("4", "22", seed + 3, 12, 1.0),
        "24": node("VaeDecodeTextureTrellis", samples=["23", 0], vae=["12", 0], shape_subdivides=["21", 1]),
        "25": node("RemeshMesh", mesh=["21", 0], resolution=512, sign_mode="solid", band=1.0, project_back=0.0,
                   fix_poles=False, smooth_iters=20, drop_small_components=0.01, precluster_max_verts=20000000,
                   **{"sign_mode.fill": 20.0, "sign_mode.qef": False}),
        "26": node("DecimateMesh", mesh=["25", 0], target_face_count=faces, placement_mode="midpoint"),
        "27": node("MeshSmoothNormals", mesh=["26", 0], crease_angle=180.0),
        "28": node("UnwrapMesh", mesh=["27", 0], segmenter="pec", resolution=1024, padding=2, weld_distance=0.0002),
        "29": node("BakeTextureFromVoxel", mesh=["28", 0], voxel_colors=["24", 0], texture_size=1024,
                   reference_mesh=["21", 0]),
        "30": node("ApplyTextureToMesh", mesh=["28", 0], base_color=["29", 0]),
        "31": node("MeshSmoothNormals", mesh=["30", 0], crease_angle=180.0),
        "32": node("SaveGLB", mesh=["31", 0], filename_prefix="starhunter/mesh"),
    }


def main():
    sys.stdout.reconfigure(errors="replace")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", help="ComfyUI 주소")
    ap.add_argument("--ckpt", help="이미지 모델 이름 일부")
    ap.add_argument("--image", help="그림을 새로 만들지 않고 이 전신 그림을 쓴다")
    ap.add_argument("--seed", type=int, default=20260101)
    ap.add_argument("--faces", type=int, default=15000, help="게임용 면 수")
    ap.add_argument("--detail", type=int, default=1024, help="3D 해상도 (메모리가 부족하면 512)")
    a = ap.parse_args()

    from_file = Path(a.image).read_bytes() if a.image else None
    cut = art.cutter()
    if not cut:
        sys.exit('배경 제거 도구가 없어요.\n  python -m pip install "rembg[cpu]" pillow')
    from PIL import Image

    comfy = Comfy(a.url)
    if "Trellis2Conditioning" not in comfy.get("/object_info/Trellis2Conditioning"):
        sys.exit("이 ComfyUI에는 TRELLIS.2 노드가 없어요. ComfyUI를 최신 버전으로 올려 주세요.")
    missing = [m for m in MODELS if m[2] not in comfy.options(m[0], m[1])]
    if missing:
        sys.exit("3D 모델 파일이 없어요. 아래 파일을 받아 ComfyUI/models 의 해당 폴더에 넣고 ComfyUI를 다시 켜 주세요.\n"
                 + "\n".join(f"  models/{folder}/{name}\n    {repo}/resolve/main/{folder}/{name}"
                             for _, _, name, folder, repo in missing))
    pictures = []
    if not from_file:
        names = [n for n in comfy.checkpoints() if "hunyuan" not in n.lower() and "trellis" not in n.lower()]
        if a.ckpt:
            pictures = [n for n in names if a.ckpt.lower() in n.lower()]
        else:
            likes = ("illustrious", "noob", "animagine", "anime", "pony")
            pictures = [n for like in likes for n in names if like in n.lower()]
        if not pictures:
            sys.exit("이미지 모델을 --ckpt 로 골라 주세요:\n  " + "\n  ".join(names))
        print("이미지 모델:", pictures[0])

    here = Path(__file__).resolve().parent
    out = here / "sample"
    out.mkdir(exist_ok=True)
    seed = random.Random(a.seed).randrange(2**32)

    if from_file:
        clear = Image.open(io.BytesIO(from_file)).convert("RGBA")
        if clear.getchannel("A").getextrema()[0] > 128:  # 투명한 곳이 없으면 배경을 지운다
            clear = solid_cut(from_file, cut)
    else:
        print(f"{NAME} 전신 그림 만드는 중...", flush=True)
        size = SimpleNamespace(size=1024, steps=28, cfg=5.5)
        raw = comfy.run(art.default_graph(pictures[0], BODY, seed, size))
        (out / f"{NAME}-front-raw.png").write_bytes(raw)
        clear = solid_cut(raw, cut)
    buf = io.BytesIO()
    clear.save(buf, "PNG")
    (out / f"{NAME}-front.png").write_bytes(buf.getvalue())

    print("3D 모델 만드는 중... (몇 분 걸려요)", flush=True)
    uploaded = comfy.upload(f"starhunter-{NAME}.png", buf.getvalue())
    glb = comfy.run_mesh(mesh_graph(uploaded, seed, a.detail, a.faces))
    (out / f"{NAME}.glb").write_bytes(glb)

    bundle = here / "sample.zip"
    with zipfile.ZipFile(bundle, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorted(out.iterdir()):
            z.write(p, p.name)
    print(f"\n끝났어요.\n  모델: {out / (NAME + '.glb')} ({len(glb) // 1024:,} KB)\n  묶음 파일: {bundle}")


if __name__ == "__main__":
    main()
