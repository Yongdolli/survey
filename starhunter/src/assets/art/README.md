# 캐릭터 일러스트 넣는 곳

이 폴더에 그림을 넣고 다시 빌드하면 대사창, 보스·필살기 컷인, 영웅 선택 화면의 초상화가
3D 스냅샷 대신 그 그림으로 바뀐다. 그림이 없는 캐릭터는 지금처럼 3D 모습이 나온다.

## ComfyUI로 한 번에 뽑기

ComfyUI를 켠 상태에서 [`tools/comfy_art.py`](../../../tools/comfy_art.py)를 실행하면 아래 이름대로 저장된다.

    python -m pip install "rembg[cpu]" pillow
    python tools/comfy_art.py --only ria     # 화풍 확인
    python tools/comfy_art.py                # 전체

## 파일 이름

- `ria.png` — 기본 표정
- `ria-angry.png` — 필살기와 전투 대사 (없으면 기본 표정)
- `ria-happy.png` — 승리 대사 (없으면 기본 표정)

이름: `ria` `nova` `kai` `rex` `mira` `luna` (영웅), `byeol` (안내하는 별),
`golem` `raider` `starknight` `queen` `titan` `sovereign` (보스).

## 그림 규격

- 정사각형, 1024×1024 (게임 용량 때문에 `.webp`로 저장하고 한 장 150KB 이하 권장)
- **배경 투명** (생성 후 배경 제거), 상반신, 정면에서 살짝 옆
- 여섯 영웅은 같은 모델, 같은 화풍 설정으로 뽑아야 한 게임처럼 보인다

## 프롬프트

캐릭터별 프롬프트와 표정은 `tools/comfy_art.py` 위쪽에 있다. 바꾸고 싶으면 거기를 고친다.
