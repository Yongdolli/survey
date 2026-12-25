# 3D 모델 넣는 곳

`<이름>.glb` 파일을 넣고 다시 빌드하면 게임 속 캐릭터·몬스터가 그 모델로 바뀐다.
없는 이름은 지금의 모습 그대로 나온다. 셀 셰이딩은 자동으로 입혀진다.

## 이름

- 영웅: `ria` `nova` `kai` `rex` `mira` `luna`
- 적: `sprout` `archer` `bomber` `caster` `knight` `lancer` `guard` `healer` `sniper` `seraph`
  `bat` `slime` `slimelet` `shroom` `spider` `wisp` `ghost` `prism` `imp` `magma` `turret` `golemite`
- 보스: `golem` `raider` `starknight` `queen` `titan` `sovereign`
- 안내하는 별: `byeol`

## 모델 규격

- `.glb` 하나에 텍스처 포함. **앞면이 +Z**, 위가 +Y. 크기와 위치는 게임이 맞춘다.
- **삼각형 5천~2만 개, 텍스처 512px**, 한 개 1MB 이하. 이미지→3D 결과물은 보통 훨씬 무거우니 줄여야 한다.
- 게임은 HTML 파일 하나로 묶이므로 모델과 그림을 합쳐 10MB를 넘기지 않는다.
- 애니메이션이 있으면 클립 이름에 `idle`, `run`, `attack`, `die`, `cheer`를 넣는다.
  없으면 모델 전체를 튕기고 기울이는 동작이 붙는다. 몬스터는 이것으로 충분하고,
  사람 모양 캐릭터는 뼈대와 동작이 있는 편이 훨씬 낫다.

## 내 컴퓨터의 ComfyUI로 만들기

`tools/comfy_sample.py` 는 리아 한 명을 전신 그림 → TRELLIS.2 3D → 텍스처 GLB 순서로 만든다. 설치와 실행 방법은 파일 위쪽에 있다. Hunyuan3D는 라이선스가 한국에서의 사용을 허용하지 않으므로 쓰지 않는다.
