# 우주전쟁: 여정 (War of the Worlds: The Journey) — 한글판 웹 보드게임

H. G. 웰스 원작 『우주전쟁』을 바탕으로 한 1~4인 협동 카드 게임을 브라우저에서 바로 즐길 수 있게 만든 한글판입니다.
룰북 v0.5 (Phil Gooch & Dom Wright, © 2026 DTerm Limited)의 규칙을 그대로 따릅니다.

## ▶ 원클릭 실행 (GitHub Pages)

1. GitHub에서 **새 저장소(New repository)** 를 만듭니다 (Public 권장).
2. 이 폴더의 **모든 파일**을 저장소에 업로드합니다 (`Add file → Upload files`, 폴더째 끌어다 놓기).
   - `.github` 폴더도 꼭 함께 올리세요 (숨김 폴더). 안 보이면 아래 3번의 수동 설정을 쓰면 됩니다.
3. 저장소 **Settings → Pages → Build and deployment → Source** 를 **GitHub Actions** 로 선택합니다.
   (또는 Source를 *Deploy from a branch → main / (root)* 로 해도 됩니다.)
4. 1~2분 뒤 `https://<내아이디>.github.io/<저장소이름>/` 주소로 접속하면 바로 게임이 열립니다.

이 주소 하나만 친구에게 보내면 됩니다. 설치는 필요 없습니다.

## 🎮 플레이 방법

- **AI 동료와 시작**: 혼자 또는 AI 1~3명과 협동. 같은 기기에서 여러 사람이 번갈아 할 수도 있습니다.
- **온라인 방 만들기**: 방 코드/링크가 생깁니다. 친구가 링크로 들어오면 자리에 앉고, 빈 자리는 AI가 채웁니다 (최대 4명).
- **방 참가하기**: 5자리 코드를 입력하거나 친구가 보낸 링크를 누르세요.
- 연결이 끊기면 그 자리는 AI가 대신하고, 같은 링크로 다시 들어오면 자리로 돌아옵니다.
- 온라인은 P2P(WebRTC, PeerJS 공개 중계 서버)로 연결되어 별도 서버가 필요 없습니다.

게임 시작 전과 게임 중 **❔ 규칙** 버튼에서 요약 설명을 볼 수 있습니다.

## 구현된 규칙
- §3 셋업 (박테리아는 비축 더미 위쪽 절반), §4 차례, §5 휴식(보급/회수), §6 전투(직격·잔해·전원 반격),
  §7 숨기(사다리·매복), §8 도망, §9 생존자(J 회수/Q 피난처/K 집결), §10 에이스, §11 동행(아내·화자·부목사, 서약),
  §12 승패, §13 난이도, §14 비밀 미션과 연대기(탭)
- 귀환 여정(§15)과 오버로드(§16)는 다음 버전 예정

## 폴더 구조
```
index.html        시작 화면
css/style.css     화면 디자인
js/data.js        54장 카드 데이터(한글), 미션, 연대기
js/engine.js      룰 엔진
js/ai.js          AI 동료
js/net.js         온라인 협동(PeerJS)
js/ui.js          화면·연출
js/main.js        로비·진행
assets/cards      카드 일러스트 (Art Nouveau Cards 기반 합성)
assets/sfx, bgm   효과음·배경음
test/sim.js       AI 자동 대전 테스트 (node test/sim.js)
```

## 사용한 에셋
Art Nouveau Cards (gegx), Kenney Impact/Interface Sounds (CC0), NextGen Combat Impact Kit (CC0), CrispCards, Card Game SFX Lite,
Free Card Game Sounds, sfxmint, soundza, Fantasy HUD Sampler (antahonist), 배경음 bgm_dungeon / Dripstone Depths.
