// 우주전쟁: 여정 — 카드 데이터 (룰북 v0.5 / 54장 카드 맵 기준)
export const SUITS = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const SUIT_LABEL = { S: '화성인 (적)', H: '장소 (쉼터)', D: '무기 (공격 ×2)', C: '물건 (공격 = 숫자)' };
export const SUIT_LABEL_EN = { S: 'MARTIANS', H: 'LOCATIONS', D: 'HUMANITY', C: 'ARTEFACTS' };
export const RANK_LABEL = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
export const rankLabel = r => RANK_LABEL[r] || String(r);

// [rank, 한글 이름, 영문 이름, 한글 인용, 영문 인용, 능력 요약]
const RAW = {
  S: [
    [1, '전투 기계', 'The Fighting Machine', '여러 채의 집보다 높은, 괴물 같은 삼각대.', 'A monstrous tripod, higher than many houses.', '가장 강한 화성인이에요. 숨을 수 없어요. 살아있는 사람 1명마다 체력이 10씩 늘어나요.'],
    [13, '화성인 사령관', 'The Martian Commander', '거대하고 냉정하며 무정한 지성.', 'Intellects vast and cool and unsympathetic.', '거대 기계예요. 체력과 공격이 매우 높아요.'],
    [12, '조작 기계', 'The Handling Machine', '일종의 금속 거미.', 'A sort of metallic spider.', '거대 기계예요. 체력과 공격이 매우 높아요.'],
    [11, '비행 기계', 'The Flying Machine', '구덩이 건너편, 납작하고 거대하고 기이한 비행 기계가 놓여 있었다.', 'Across the pit, flat and vast and strange, lay the great flying-machine.', '거대 기계예요. 체력과 공격이 매우 높아요.'],
    [10, '구덩이', 'The Pit', '화성인들은 잠도 없이, 지칠 줄 모르고 두드리고 휘젓고 있었다.', 'The Martians were hammering and stirring, sleepless, indefatigable.', ''],
    [9, '인간 우리', 'The Human Cage', '그는 그들을 하나씩 집어 거대한 금속 운반통에 넣었다.', 'He picked them up one by one into the great metallic carrier.', ''],
    [8, '열선', 'The Heat-Ray', '희미한 빛줄기의 유령이 그것에서 깜박이며 뿜어져 나왔다.', 'The ghost of a beam of light seemed to flicker out from it.', ''],
    [7, '검은 연기', 'Black Smoke', '블랙프라이어스 다리 아치 사이의 검은 증기.', 'A black vapour between the arches of Blackfriars Bridge.', ''],
    [6, '붉은 잡초', 'The Red Weed', '놀라운 활력으로 무성하게 자라났다.', 'It grew with astonishing vigour and luxuriance.', ''],
    [5, '굴착 기계', 'The Excavating Machine', '초록빛 증기를 뿜어내며.', 'Emitting jets of green vapour.', ''],
    [4, '강철 촉수', 'Steely Tentacles', '길고 금속성인 뱀 같은 촉수가 구멍으로 천천히 더듬어 들어왔다.', 'A long metallic snake of tentacle came feeling slowly through the hole.', ''],
    [3, '나사 풀리는 장치', 'The Unscrewing Mechanism', '잠시 멈춤. 또 나사를 푸는 소리.', 'A pause. More unscrewing.', ''],
    [2, '원통', 'The Cylinder', '인공물이다—속이 비었고—끝이 돌려서 열린다!', 'Artificial—hollow—with an end that screwed out!', ''],
  ],
  H: [
    [1, '프림로즈 힐', 'Primrose Hill', '뒤집힌 기계 속에 쓰러진 쉰 명의 화성인.', 'Fifty dead Martians in their overthrown machines.', '최종 목적지예요. 여기서는 1번만 행동할 수 있어요.'],
    [13, '화자', 'The Narrator', '나만큼 화성인의 활동을 많이 본 사람은 없다.', 'No one saw so much of the Martians in action as I.', '동료가 되면, 대장이 다음에 나올 길 카드를 미리 볼 수 있어요. 위급할 때 떠나보내면 공격을 10 막아줘요.'],
    [12, '화자의 아내', "The Narrator's Wife", '왔어요. 알았어요—알았다고요——', 'I came. I knew—knew——', '동료가 되면, 모두 카드를 1장씩 더 들 수 있어요. 끝까지 함께 도착하면 좋은 결말이에요. 위급할 때 떠나보내면 공격을 10 막아줘요.'],
    [11, '부목사', 'The Curate', '우리가 무슨 죄를 지었단 말입니까?', 'What sins have we done?', '동료가 되면 짐이 돼요. 모두 카드를 1장씩 덜 들고, 숨거나 도망칠 수 없어요.'],
    [10, '폐허가 된 집', 'The Ruined House (Mortlake)', '건물은 사라졌다. 완전히 부서지고, 가루가 되었다.', 'The building had vanished, completely smashed, pulverised.', ''],
    [9, '레더헤드', 'Leatherhead', '기억하건대, 헤어질 때 그녀의 얼굴은 몹시 창백했다.', 'Her face, I remember, was very white as we parted.', ''],
    [8, '핼리퍼드', 'Halliford', '검은 연기에 갇혀 고립된, 햇빛의 작은 섬.', 'A little island of daylight, cut off by the Black Smoke.', ''],
    [7, '웨이브리지', 'Weybridge & Shepperton', '목이 잘린 거인은 술 취한 거인처럼 비틀거렸다.', 'The decapitated colossus reeled like a drunken giant.', ''],
    [6, '워킹', 'Woking', '그러더니 그녀는 갑자기 돌아서서 안으로 들어갔다.', 'Then abruptly she turned and went in.', ''],
    [5, '촙햄 로드', 'Chobham Road', '이 불타는 죽음, 이 보이지 않는 열의 칼.', 'This flaming death, this invisible sword of heat.', ''],
    [4, '모래 채취장', 'The Sand Pits', '원통은 이미 열려 있었다.', 'The cylinder was already opened.', ''],
    [3, '호셀 공유지', 'Horsell Common', '무언가가 원통에서 천천히, 힘겹게 솟아오르고 있었다.', 'Something was rising slowly and painfully out of the cylinder.', ''],
    [2, '오터쇼 천문대', 'Ottershaw Observatory', '어둡고 고요한 천문대.', 'The black and silent observatory.', ''],
  ],
  D: [
    [1, '군함 썬더 차일드', 'HMS Thunder Child', '그녀는 아직 살아 있었다. 두 번째 화성인을 향해 곧장 돌진했다.', 'She was alive still. She headed straight for a second Martian.', '이 카드로 공격하면 20 피해를 주고, 이번에 받을 화성인 공격이 10 줄어요. 한 번 쓰면 게임에서 사라져요.'],
    [13, '총사령관', 'The Commander-in-Chief', '그들을 막는 것은 불가능하다.', 'It is impossible to stop them.', '이 카드로 공격할 때 2~10 중 원하는 숫자를 고를 수 있어요. 고른 숫자의 2배만큼 피해를 줘요.'],
    [12, '동생', 'The Brother', '그가 쏘자, 사내는 쓰러졌다.', 'He fired, and the man dropped.', '이 카드로 공격하면 20 피해를 주고, 이번에 받을 화성인 공격이 모두 5씩 줄어요.'],
    [11, '포병', 'The Artilleryman', '우리는 몰살당하지 않을 거야.', "We're not going to be exterminated.", '이 카드로 공격하면, 전에 버린 ♦ 카드 중 1장을 골라 다시 손으로 가져옵니다.'],
    [10, '철도 열차', 'The Railway Train', '열차는 피난민으로 꽉 차 있었다.', 'The train was packed with refugees.', ''],
    [9, '외륜 증기선', 'The Paddle Steamer', '증기선은 오스텐드로 간다고들 했다.', 'The steamer was going, they said, to Ostend.', ''],
    [8, '철갑함', 'Ironclads', '해협 함대, 증기를 올리고 출격 준비 완료.', 'The Channel Fleet, steam up and ready for action.', ''],
    [7, '포탄', 'Artillery Shells', '포탄이 그것의 정면에서 정통으로 터졌다.', 'The shell burst clean in the face of the Thing.', ''],
    [6, '맥심 기관총', 'Maxim Guns', '그들이 퍼붓는 요란한 일제 사격.', 'The rattling fusillade of their fire.', ''],
    [5, '야포', 'Field Guns', '갑작스러운 가까운 굉음에 심장이 덜컥했다.', 'The sudden near concussion made my heart jump.', ''],
    [4, '전신과 신문', 'Telegraph & Newspapers', '템스 계곡의 끔찍한 학살!', 'Fearful massacres in the Thames Valley!', ''],
    [3, '조랑말 마차', 'The Pony-Chaise', '"고삐를 줘요." 그녀는 조랑말 옆구리에 채찍을 내리쳤다.', '‘Give me the reins’, she said, and laid the whip along the pony’s side.', ''],
    [2, '망원경', 'The Telescope', '시야 속을 헤엄치는 작고 둥근 행성.', 'The little round planet swimming in the field.', ''],
  ],
  C: [
    [1, '지구의 박테리아', 'Terrestrial Bacteria', '신이 이 땅 위에 두신 가장 하찮은 것들.', 'The humblest things that God has put upon this earth.', '언제든 공짜로 쓸 수 있어요. 눈앞의 화성인 체력이 절반으로 줄어요. 한 번 쓰면 사라져요.'],
    [13, '천문학자 오길비', 'Ogilvy the Astronomer', '화성에 인간 같은 것이 있을 확률은 백만분의 일이다.', 'The chances against anything manlike on Mars are a million to one.', '이 카드로 공격할 때 2~10 중 원하는 숫자를 골라, 그만큼 피해를 줘요.'],
    [12, '엘핀스톤 양', 'Miss Elphinstone', '분노로 하얗게 질려 떨면서.', 'White and trembling with fury.', '이 카드로 공격하면 10 피해를 주고, 이번에 받을 화성인 공격이 모두 5씩 줄어요.'],
    [11, '헨더슨', 'Henderson', '그는 소식을 전보로 치려고 기차역으로 들어갔다.', 'He went into the railway station to telegraph the news.', '이 카드로 공격하면, 전에 버린 ♣ 카드 중 1장을 골라 다시 손으로 가져옵니다.'],
    [10, '고기 칼', 'The Meat Chopper', '마지막 한 줌의 인간다움으로, 나는 칼날을 돌렸다.', 'With one last touch of humanity I turned the blade back.', '부목사가 동료일 때 이 카드를 버리면 부목사를 떠나보낼 수 있어요. 공짜로 쓸 수 있어요.'],
    [9, '흩어진 금화', 'Scattered Sovereigns', '그는 그 더미를 멍하니 바라보았다.', 'He looked stupidly at the heap.', ''],
    [8, '검은 가루', 'Black Dust', '그것은 그들을 덮어 윤곽을 부드럽게 만들었다.', 'It covered them over, and softened their outlines.', ''],
    [7, '화성인의 잔해', 'Dead Martian Remains', '어슬렁대던 개들 덕분에 그런 조사가 가능했다.', 'The prowling dogs had left such an examination possible.', ''],
    [6, '피펫', 'The Pipette', '피를 받는 관으로 곧바로 흘려 넣었다.', 'Blood run directly into the recipient canal.', ''],
    [5, '일광 신호기', 'The Heliograph', '하늘의 저 깜박임은 다가오는 폭풍을 알린다.', 'That flicker in the sky tells of the gathering storm.', ''],
    [4, '알루미늄 막대', 'Aluminium Bars', '아직 녹슬지 않고 눈부시게 빛나는.', 'Untarnished as yet, and shining dazzlingly.', ''],
    [3, '초록빛 연기', 'Greenish Smoke', '세 번 뚜렷하게 뿜어진, 빛나는 초록빛 연기.', 'Luminous greenish smoke in three distinct puffs.', ''],
    [2, '협상단의 백기', 'The White Flag of Deputation', '펄럭, 펄럭, 깃발이 나부꼈다.', 'Flutter, flutter, went the flag.', ''],
  ],
};

export const CARDS = {};
for (const s of Object.keys(RAW)) {
  for (const [rank, name, en, quote, quoteEn, ability] of RAW[s]) {
    const id = s + rank;
    CARDS[id] = { id, suit: s, rank, name, en, quote, quoteEn, ability };
  }
}
export const card = id => CARDS[id];
export const suitOf = id => id[0];
export const rankOf = id => parseInt(id.slice(1), 10);
// 방어(버리기) 값: 숫자=액면, J/Q/K=10, A=1
export const coverValue = id => { const r = rankOf(id); return r >= 11 ? 10 : r; };
export const isFace = id => rankOf(id) >= 11;

// 연대기(Chronicle) — 12개 이야기 비트. 각 2점, 승리 시에만.
export const CHRONICLE = [
  { id: 'firstBlow', name: '첫 번째 일격', desc: '3♥ 호셀 공유지에 있을 때 8♠ 열선을 격파한다.' },
  { id: 'gunners', name: '포병의 시간', desc: '7♥ 웨이브리지 & 셰퍼턴에서 ♦ 타격(5♦·6♦·7♦·J♦)으로 화성인을 격파한다.' },
  { id: 'deputation', name: '협상단', desc: '3♥ 호셀 공유지에 있을 때 2♣ 협상단의 백기를 어떤 방법으로든 버린다.' },
  { id: 'leatherhead', name: '레더헤드', desc: 'Q♥ 화자의 아내가 동행 중일 때 9♥ 레더헤드를 공개한다.' },
  { id: 'dreamer', name: '위대한 것을 꿈꾸는 자', desc: '쉼터에서 J♦ 포병을 들고 업적 버튼을 누른다 (쉼터 행동 1번 사용).', tap: ['D11'], refuge: true },
  { id: 'henderson', name: '헨더슨의 전보', desc: '4♦ 전신과 신문을 가진 채 J♣ 헨더슨을(를) 들고 업적 버튼을 누른다.', tap: ['C11', 'D4'] },
  { id: 'ogilvy', name: '망원경 앞의 오길비', desc: '2♦ 망원경을 가진 채 K♣ 오길비를 들고 업적 버튼을 누른다.', tap: ['C13', 'D2'] },
  { id: 'roadEast', name: '동쪽으로 가는 길', desc: '3♦ 조랑말 마차와 함께 Q♣ 엘핀스톤 양을(를) 들고 업적 버튼을 누른다.', tap: ['C12', 'D3'] },
  { id: 'steamer', name: '증기선에 올라', desc: '9♦ 외륜 증기선과 함께 Q♦ 동생을(를) 들고 업적 버튼을 누른다.', tap: ['D12', 'D9'] },
  { id: 'guns', name: '대포를 올려라', desc: '포병 ♦(5♦·6♦·7♦)를 가진 채 K♦ 총사령관을(를) 들고 업적 버튼을 누른다.', tap: ['D13', ['D5', 'D6', 'D7']] },
  { id: 'narrator', name: '화자가 기록하다', desc: '6♥ 워킹에 있을 때 동행 K♥ 화자를 들고 업적 버튼을 누른다.', companionTap: 'H13', at: 'H6' },
  { id: 'home', name: '무사히 집으로', desc: '(귀환 여정 전용) 인물을 받아줄 장소로 돌려보낸다.', disabled: true },
];

// 미션 카드 — 출발 여정용 (귀환 여정 전용 미션은 제외)
export const MISSIONS = [
  { id: 'keepWife', name: '화자의 아내를 지켜라', pts: 2, desc: '프림로즈 힐에 도착할 때 Q♥ 화자의 아내가 함께 있어야 한다.' },
  { id: 'keepNarrator', name: '화자를 지켜라', pts: 3, desc: 'K♥ 화자가 살아남아 모든 것을 기록하도록, 프림로즈 힐까지 함께한다.' },
  { id: 'keepCurate', name: '부목사를 지켜라', pts: 5, group: 'curate', desc: '짐인 J♥ 부목사를 프림로즈 힐까지 끝까지 데려간다.' },
  { id: 'dispatchCurate', name: '부목사를 처리하라', pts: 2, bonus: 5, group: 'curate', desc: '10♣ 고기 칼로 부목사를 끝낸다. 10♥ 폐허가 된 집에서 하면 5점.' },
  { id: 'takeCurate', name: '화성인에게 부목사를 내줘라', pts: 2, bonus: 5, group: 'curate', desc: '화성인이 부목사를 데려가게 한다. 10♥ 폐허가 된 집에서 하면 5점.' },
  { id: 'holdOgilvy', name: '오길비를 지켜라', pts: 3, hold: 'C13', desc: 'K♣ 오길비를 프림로즈 힐까지 손에 들고 간다.' },
  { id: 'holdElph', name: '엘핀스톤 양을 지켜라', pts: 3, hold: 'C12', desc: 'Q♣ 엘핀스톤 양을 프림로즈 힐까지 손에 들고 간다.' },
  { id: 'holdHenderson', name: '헨더슨을 지켜라', pts: 3, hold: 'C11', desc: 'J♣ 헨더슨을 프림로즈 힐까지 손에 들고 간다.' },
  { id: 'holdCommander', name: '총사령관을 지켜라', pts: 3, hold: 'D13', desc: 'K♦ 총사령관을 프림로즈 힐까지 손에 들고 간다.' },
  { id: 'holdBrother', name: '동생을 지켜라', pts: 3, hold: 'D12', desc: 'Q♦ 동생을 프림로즈 힐까지 손에 들고 간다.' },
  { id: 'holdArtillery', name: '포병을 지켜라', pts: 3, hold: 'D11', desc: 'J♦ 포병을 프림로즈 힐까지 손에 들고 간다.' },
  { id: 'holdThunder', name: '썬더 차일드를 아껴라', pts: 5, hold: 'D1', desc: 'A♦ 썬더 차일드를 쓰지 않고 프림로즈 힐까지 지닌다.' },
  { id: 'holdBacteria', name: '박테리아를 믿어라', pts: 5, hold: 'C1', desc: 'A♣ 지구의 박테리아를 쓰지 않고 프림로즈 힐까지 지닌다.' },
  { id: 'lastStand', name: '최후의 저항', pts: 2, desc: '프림로즈 힐에서 화성인을 격파한다.' },
  { id: 'machinesFall', name: '기계가 쓰러지다', pts: 5, desc: '프림로즈 힐에서 A♠ 전투 기계를 쓰러뜨린다.' },
  { id: 'travelLight', name: '가볍게 여행하라', pts: 3, desc: '카드를 한 장도 들지 않고 프림로즈 힐에 도착한다 (카드도, 에이스도 없이).' },
  { id: 'arriveLaden', name: '가득 싣고 도착하라', pts: 3, desc: '최대 장수까지 카드를 꽉 채워 프림로즈 힐에 도착한다.' },
  { id: 'exhaust', name: '보급품을 바닥내라', pts: 3, desc: '보급품 더미가 빈 채로 프림로즈 힐에 도착한다.' },
  { id: 'salvage', name: '잔해를 수습하라', pts: 3, desc: '방패(부서진 기계) 합계 5 이상을 가진 채 프림로즈 힐에 도착한다.' },
  { id: 'takeNothing', name: '아무것도 취하지 마라', pts: 3, desc: '방패를 한 번도 얻지 않고 프림로즈 힐에 도착한다.' },
  { id: 'noOneLeft', name: '아무도 남겨두지 마라', pts: 2, coop: true, desc: '협동 전용: 모든 여행자가 살아서 프림로즈 힐에 도착한다.' },
  { id: 'ingenuity', name: '인간의 창의력', pts: 3, desc: '♦ 인류 기술 카드 3장 이상을 지닌 채 프림로즈 힐에 도착한다.' },
];
export const missionById = id => MISSIONS.find(m => m.id === id);
