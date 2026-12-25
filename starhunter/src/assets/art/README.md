# 캐릭터 일러스트 넣는 곳

이 폴더에 그림을 넣고 다시 빌드하면 대사창, 보스·필살기 컷인, 영웅 선택 화면의 초상화가
3D 스냅샷 대신 그 그림으로 바뀐다. 그림이 없는 캐릭터는 지금처럼 3D 모습이 나온다.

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

공통 앞부분:

    masterpiece, best quality, anime game character portrait, upper body, three-quarter view,
    clean cel shading, sharp lineart, vivid colors, simple white background

공통 제외어:

    lowres, bad anatomy, extra fingers, text, watermark, signature, complex background

| 파일 | 덧붙일 내용 |
|---|---|
| ria | 1girl, wind archer, mint green hair, high ponytail, amber eyes, cropped white hooded jacket with mint trim, navy top, cheerful smile |
| nova | 1girl, star mage, long lavender hair, violet eyes, large dark purple witch hat with gold star, dark purple dress and cape, pink ribbon |
| kai | 1boy, storm spearman, spiky blue hair, blue eyes, white silver armor, red scarf, dark navy coat, serious |
| rex | 1boy, gunslinger, swept silver hair, tan skin, amber eyes, goggles on head, dark red coat, orange scarf, fang grin |
| mira | 1girl, spirit summoner, pink twin buns with twintails, pink eyes, white and teal dress, flower hair ornament, cat smile |
| luna | 1girl, moon hunter, long pale silver hair, hime cut, golden eyes, silver cat ears, dark navy dress and cape with gold trim, calm |
| byeol | no humans, cute yellow star mascot with big blue eyes and blush, glowing |
| golem | no humans, giant moss covered stone golem, horns, glowing yellow eyes and core |
| raider | 1boy, bandit king, wild orange hair, gold crown, fur collar, red cape, twin axes, fanged grin |
| starknight | dark knight, closed helmet with horns, glowing pink eyes, deep purple armor, great sword |
| queen | 1girl, crystal queen, long pale lilac hair, purple eyes, crystal crown, purple gown, crystal wings, cold smile |
| titan | no humans, colossal lava golem, orange horns, molten cracks, glowing core |
| sovereign | 1boy, star emperor, very long white gold hair, golden eyes, gold armor, halo, golden light wings, arrogant |

표정은 `angry expression, shouting` 또는 `happy, closed eyes smile`을 덧붙이고
시드는 기본 그림과 같게 둔다.
