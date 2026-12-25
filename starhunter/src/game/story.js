// The story of the climb. A line is [speaker, text, face]. 'hero' is whoever you are playing;
// 'byeol' is the fallen star that guides you.

export const SPEAKERS = {
  byeol: { name: '별이', color: '#ffc938' },
  golem: { name: '이끼 골렘', color: '#6fc456' },
  raider: { name: '노을 약탈왕', color: '#ff8a3d' },
  starknight: { name: '별을 삼킨 기사', color: '#ff6fd0' },
  queen: { name: '수정 여왕', color: '#c46bff' },
  titan: { name: '용암 거신', color: '#ff6a2a' },
  sovereign: { name: '별의 군주', color: '#e8a80a' },
};

// each hero sounds different
const VOICE = {
  ria: { hello: '별이 떨어졌다고? 좋아, 내 화살로 되찾아 올게!', ready: '이 정도에 겁먹을 줄 알았어?', win: '해냈다! 다음 층도 문제없어.', end: '밤하늘이 다시 반짝여. …예쁘다.' },
  nova: { hello: '별빛 마법의 원천이 사라지면 곤란하거든. 같이 가 줄게.', ready: '마침 시험해 보고 싶은 주문이 있었어.', win: '계산대로야. 다음으로 가자.', end: '이 빛, 연구 노트에 꼭 적어 둬야지.' },
  kai: { hello: '말은 됐어. 길만 안내해.', ready: '비켜. 두 번 말하지 않는다.', win: '…끝났다. 가자.', end: '지켜야 할 걸 지켰을 뿐이야.' },
  rex: { hello: '별을 되찾으면 보상은 두둑하겠지? 농담이야, 반쯤은.', ready: '자, 누가 더 빠른지 볼까!', win: '깔끔하게 한 건 끝!', end: '보상? 이 하늘이면 충분해.' },
  mira: { hello: '정령들이 울고 있어요. 저도 함께 갈게요!', ready: '얘들아, 힘을 빌려줘!', win: '다들 무사하지? 다행이다!', end: '정령들이 노래해요. 들려요?' },
  luna: { hello: '달은 별 없이 외로워. …그러니 되찾아야지.', ready: '달이 지켜보고 있어.', win: '고요해졌네.', end: '오늘 밤은 달도 웃고 있어.' },
};
export const voice = (hero, key) => ['hero', VOICE[hero][key], key === 'win' || key === 'end' ? 'happy' : key === 'ready' ? 'angry' : 'open'];

export const prologue = (hero) => [
  ['byeol', '살려 줘서 고마워! 나는 별이. 하늘에서 떨어진 작은 별이야.'],
  ['byeol', '누군가 밤하늘의 별들을 모조리 탑 꼭대기로 끌어내렸어. 이대로면 밤이 영영 깜깜해져.'],
  voice(hero, 'hello'),
  ['byeol', '고마워! 기억해 — 움직이면 피하고, 멈추면 화살이 나가. 위험하면 굴러!'],
];

// entering each land, by chapter index
export const CHAPTER_TALK = [
  [['byeol', '여긴 탑의 첫 층, 초록 숲이야. 별 조각 때문에 숲 생물들이 사나워졌어.'], ['byeol', '문 위의 표시를 보고 갈 길을 골라. 위험한 길일수록 보상이 커!']],
  [['byeol', '노을 협곡이야. 별 조각을 노리는 약탈자들의 소굴이지.'], ['byeol', '저격수의 빨간 선을 조심해. 선이 멈추면 바로 굴러!']],
  [['byeol', '서리 성채… 탑의 문지기가 사는 곳이야.'], ['byeol', '그 기사는 원래 별을 지키던 수호자였대. 무슨 일이 있었던 걸까.']],
  [['byeol', '성채 위에 이런 동굴이 있었다니! 여기부터는 상층이야.'], ['byeol', '수정이 별빛을 빨아들이고 있어. 광선을 조심해!']],
  [['byeol', '앗 뜨거! 화산의 심장이 별의 힘으로 끓고 있어.'], ['byeol', '용암 자국을 밟지 마. 발밑을 잘 봐!']],
  [['byeol', '별의 정원이야. 빼앗긴 별들이 전부 여기 있어.'], ['byeol', '마지막이야. 별의 군주만 물리치면 밤하늘이 돌아와!']],
];

export const BOSS_TALK = {
  golem: { intro: [['golem', '쿠우웅… 숲의… 잠을… 깨우지 마라…']], down: [['golem', '머리가… 맑아졌다… 고맙다, 작은 사냥꾼…']] },
  raider: { intro: [['raider', '하! 별 조각은 전부 내 거다. 갖고 싶으면 빼앗아 봐!']], down: [['raider', '쳇… 졌다. 탑 위의 그 녀석은 나 같은 건 상대도 안 될걸.']] },
  starknight: { intro: [['starknight', '돌아가라. 별은… 누구에게도… 넘기지 않는다.'], ['byeol', '별을 삼켜서 정신을 잃은 거야! 깨워 줘!']], down: [['starknight', '나는… 별을 지키려 했다. 상층의 군주에게 빼앗기기 전에….'], ['starknight', '부탁한다. 그를 막아 다오.']] },
  queen: { intro: [['queen', '어머, 귀여운 손님. 내 거울 속에 영원히 장식해 줄게.']], down: [['queen', '내 거울이… 깨지다니…. 별빛이란 건 가둘 수 없는 거구나.']] },
  titan: { intro: [['titan', '타올라라! 모든 것이 재가 될 때까지!']], down: [['titan', '불길이… 잦아든다…. 이제 잠들 수 있겠군.']] },
  sovereign: { intro: [['sovereign', '별은 가장 높은 곳에 있는 자의 것. 곧 밤하늘 전체가 나의 왕관이 되리라.'], ['byeol', '별은 누구 것도 아니야! 모두가 올려다보는 거라고!']], down: [['sovereign', '어째서… 혼자 가진 빛은… 이토록 차가웠나….']] },
};

export const ending = (hero, act2) => act2 ? [
  ['byeol', '해냈어! 별들이 전부 하늘로 돌아가고 있어!'],
  voice(hero, 'end'),
  ['byeol', '나도 이제 돌아가야 해. 밤에 올려다보면, 가장 반짝이는 게 나야!'],
] : [
  ['byeol', '문지기를 깨웠어! 별이 절반은 돌아왔어.'],
  voice(hero, 'win'),
  ['byeol', '하지만 진짜 범인은 더 위에 있어. 별의 상층이 열렸어!'],
];
