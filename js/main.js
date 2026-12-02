// 로비 · 게임 진행 컨트롤러 (로컬/방장/참가자)
import * as E from './engine.js';
import { aiAction, aiFree } from './ai.js';
import { Host, Client, makeCode } from './net.js';
import * as UI from './ui.js';
import { unlock, sfx, playBgm, setPref, getPrefs, isUnlocked, TRACKS, setTrack, getTrack } from './audio.js';
import { titleSVG } from './painter.js';
import { ic } from './icons.js';

const $ = s => document.querySelector(s);
const AI_NAMES = ['오길비', '엘핀스톤', '헨더슨', '포병', '동생', '부목사'];
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('wotw-' + k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem('wotw-' + k, JSON.stringify(v)) };
let settings = store.get('settings', { limitMod: 0, missions: true, chronicle: true, pledge: false, speed: 'normal' });
let myName = store.get('name', '');
let localSeats = store.get('localSeats', ['human', 'ai', 'ai', 'ai']);

// ═════════ 세션 ═════════
let mode = null; // 'local' | 'host' | 'client'
let game = null, host = null, client = null, mySeat = 0, lobbySeats = [], aiTimer = null, lastSeats = null;

const session = {
  mySeats() {
    if (!game && !UI.current()) return [];
    const s = (UI.current() || game);
    if (mode === 'client') return [mySeat];
    return s.seats.filter(x => x.kind === 'human').map(x => x.i);
  },
  act(seat, action) {
    unlock();
    if (mode === 'client') { client.send({ t: 'act', seat, action }); return; }
    const r = E.apply(game, seat, action);
    if (!r.ok) { UI.toast(r.msg, true); return; }
    publish();
  },
  onIdle() { scheduleAI(); },
  canRestart: () => mode !== 'client',
  restart() { startGame(lastSeats); },
  toLobby() { leave(); },
};

function publish() {
  const snap = E.clone(game);
  UI.push(snap);
  if (host) host.broadcast(peer => ({ t: 'state', state: snap, you: seatOfPeer(peer) }));
  scheduleAI();
}
const seatOfPeer = peer => game ? (game.seats.find(s => s.owner === peer)?.i ?? -1) : -1;
const isAI = i => game && game.seats[i] && game.seats[i].kind === 'ai';

function scheduleAI() {
  if (!game || game.result || mode === 'client' || aiTimer) return;
  const p = game.pending;
  const freeCand = aiFree(game, isAI);
  if (!freeCand && !(p && isAI(p.seat))) return;
  const base = settings.speed === 'fast' ? 220 : settings.speed === 'slow' ? 1100 : 600;
  aiTimer = setTimeout(() => {
    aiTimer = null;
    if (!game || game.result) return;
    if (!UI.isIdle()) return; // 연출이 끝나면 onIdle에서 다시 호출
    const f = aiFree(game, isAI);
    if (f) { const r = E.apply(game, f.seat, f.action); if (r.ok) { aiChat(f); publish(); } return; }
    const pp = game.pending;
    if (pp && isAI(pp.seat)) {
      const a = aiAction(game, pp.seat);
      const r = a ? E.apply(game, pp.seat, a) : { ok: false };
      if (!r.ok) { console.warn('AI 실패', a, r); return; }
      aiChat({ seat: pp.seat, action: a });
      publish();
    }
  }, base);
}
// AI가 가끔 말을 겁니다 (협동 분위기)
function aiChat({ seat, action }) {
  if (Math.random() > 0.35) return;
  const lines = {
    hide: ['숨자!', '쉿… 조용히'], flee: ['도망치자!', '지금은 무리야'], fight: ['해보자!', '내가 앞장설게'],
    bacteria: ['박테리아다!'], sacrifice: ['…미안합니다, 신부님'], chopper: ['어쩔 수 없었어'], tap: ['이야기를 남기자'],
  };
  const L = lines[action.type]; if (!L) return;
  E.apply(game, seat, { type: 'chat', text: L[Math.floor(Math.random() * L.length)] });
}

function makeSeatDefs(list) {
  let ai = 0;
  return list.map(x => ({ name: x.kind === 'ai' ? (AI_NAMES[ai++] + ' (AI)') : x.name, kind: x.kind, owner: x.owner ?? null }));
}
function startGame(list) {
  lastSeats = list;
  clearTimeout(aiTimer); aiTimer = null;
  game = E.createGame(makeSeatDefs(list), { limitMod: settings.limitMod, missions: settings.missions, chronicle: settings.chronicle, pledge: settings.pledge });
  enterGame();
  publish();
}
function enterGame() {
  UI.init(session); UI.closeModal();
  $('#lobby').classList.remove('active'); $('#game').classList.add('active');
  renderEmotes();
}
function leave() {
  setTitleArt();
  clearTimeout(aiTimer); aiTimer = null;
  if (host) host.close(); if (client) client.close();
  host = client = null; game = null; mode = null;
  $('#game').classList.remove('active'); $('#lobby').classList.add('active');
  showSub('mainMenu'); playBgm('menu');
  history.replaceState(null, '', location.pathname);
}

// ═════════ 로비 UI ═════════
function showSub(id) { for (const s of ['mainMenu', 'localSetup', 'hostSetup', 'joinSetup']) $('#' + s).classList.toggle('hidden', s !== id); }
function nameVal() { const n = ($('#nameInput').value || '').trim() || '여행자'; store.set('name', n); return n.slice(0, 10); }
function settingsHTML(readonly) {
  const d = readonly ? 'disabled' : '';
  return `<label>난이도<select data-set="limitMod" ${d}><option value="1">쉬움 (카드 1장 더)</option><option value="0">보통</option><option value="-1">어려움 (카드 1장 덜)</option></select></label>
  <label><span>비밀 목표<small>각자 몰래 받는 목표 3개 (이기면 점수)</small></span><input type="checkbox" data-set="missions" ${d} style="width:auto"></label>
  <label><span>이야기 업적<small>원작 장면을 재현하면 +2점</small></span><input type="checkbox" data-set="chronicle" ${d} style="width:auto"></label>
  <label><span>서약 (고수용)<small>부목사를 만나면 끝까지 데려가야 함</small></span><input type="checkbox" data-set="pledge" ${d} style="width:auto"></label>
  <label>AI 속도<select data-set="speed" ${d}><option value="slow">느리게</option><option value="normal">보통</option><option value="fast">빠르게</option></select></label>`;
}
function bindSettings(box) {
  box.innerHTML = settingsHTML(false);
  box.querySelectorAll('[data-set]').forEach(el => {
    const k = el.dataset.set;
    if (el.type === 'checkbox') el.checked = !!settings[k]; else el.value = String(settings[k]);
    el.onchange = () => { settings[k] = el.type === 'checkbox' ? el.checked : (k === 'limitMod' ? +el.value : el.value); store.set('settings', settings); sfx('select'); if (mode === 'host') pushLobby(); };
  });
}

function renderLocalSeats() {
  $('#localSeats').innerHTML = localSeats.map((k, i) => `<div class="seat-row" data-i="${i}"><span class="num">${i + 1}</span><span class="nm">${i === 0 ? nameVal() : k === 'ai' ? 'AI 동료' : `플레이어 ${i + 1} (같은 기기)`}</span><span class="kind ${k}">${k === 'ai' ? ic('gear') + ' AI' : ic('hat') + ' 사람'}</span></div>`).join('')
    + `<p class="hint">${localSeats.length === 1 ? '혼자: 최대 7장, 처음 4장' : `${localSeats.length}명 협동: 1인당 최대 5장, 처음 3장`} · 자리를 누르면 AI ↔ 사람(한 기기로 번갈아) 전환</p>`;
  $('#localSeats').querySelectorAll('.seat-row').forEach(r => r.onclick = () => { const i = +r.dataset.i; if (!i) return; localSeats[i] = localSeats[i] === 'ai' ? 'human' : 'ai'; store.set('localSeats', localSeats); sfx('select'); renderLocalSeats(); });
}

function pushLobby() {
  renderHostSeats();
  if (host) host.broadcast(peer => ({ t: 'lobby', seats: lobbySeats.map(s => ({ name: s.name, kind: s.kind })), settings, you: lobbySeats.findIndex(s => s.owner === peer) }));
}
function renderHostSeats() {
  $('#hostSeats').innerHTML = lobbySeats.map((s, i) => `<div class="seat-row" data-i="${i}"><span class="num">${i + 1}</span><span class="nm">${s.kind === 'none' ? '(빈 자리 — 사용 안 함)' : s.kind === 'ai' ? 'AI 동료 (참가자가 오면 교체)' : s.name}</span><span class="kind ${s.kind === 'none' ? 'open' : s.kind}">${{ human: ic('crown') + ' 방장', remote: ic('wire') + ' 친구', ai: ic('gear') + ' AI', none: '—' }[s.kind]}</span></div>`).join('');
  $('#hostSeats').querySelectorAll('.seat-row').forEach(r => r.onclick = () => {
    const i = +r.dataset.i, s = lobbySeats[i];
    if (s.kind === 'ai') s.kind = 'none'; else if (s.kind === 'none') s.kind = 'ai'; else return;
    sfx('select'); pushLobby();
  });
}

function setupHost() {
  mode = 'host'; showSub('hostSetup'); bindSettings($('#hostSetup .settings-box'));
  lobbySeats = [{ name: nameVal(), kind: 'human' }, { kind: 'ai' }, { kind: 'ai' }, { kind: 'ai' }];
  renderHostSeats();
  const code = makeCode();
  $('#roomCode').textContent = code;
  const link = `${location.origin}${location.pathname}?room=${code}`;
  $('#shareLink').value = link;
  $('#hostStatus').textContent = '방을 여는 중…';
  host = new Host(code, {
    onOpen: () => { $('#hostStatus').textContent = '방이 열렸습니다! 위 링크를 친구에게 보내세요.'; sfx('confirm'); },
    onError: (msg, retry) => { $('#hostStatus').textContent = '문제: ' + msg; if (retry) { host.close(); setupHost(); } },
    onMessage: (peer, msg) => onHostMessage(peer, msg),
    onLeave: peer => onPeerLeave(peer),
  });
}
function onHostMessage(peer, msg) {
  if (msg.t === 'hello') {
    const name = String(msg.name || '여행자').slice(0, 10);
    if (game) {
      // 게임 중 재접속: 같은 이름으로 AI가 대신하던 자리를 돌려줍니다
      const s = game.seats.find(x => x.kind === 'ai' && x.was === name) || game.seats.find(x => x.kind === 'ai' && x.was);
      if (s) { s.kind = 'remote'; s.owner = peer; s.name = name; delete s.was; UI.toast(`${name} 님이 다시 합류했습니다.`); publish(); }
      else host.send(peer, { t: 'full', msg: '게임이 이미 진행 중입니다.' });
      return;
    }
    let k = lobbySeats.findIndex(s => s.kind === 'none');
    if (k < 0) k = lobbySeats.findIndex(s => s.kind === 'ai');
    if (k < 0) { host.send(peer, { t: 'full', msg: '방이 가득 찼습니다.' }); return; }
    lobbySeats[k] = { name, kind: 'remote', owner: peer };
    sfx('relic'); UI.toast(`${name} 님이 들어왔습니다.`);
    pushLobby();
  } else if (msg.t === 'act' && game) {
    const seat = seatOfPeer(peer);
    if (seat < 0 || msg.seat !== seat) return host.send(peer, { t: 'err', msg: '당신의 자리가 아닙니다.' });
    const r = E.apply(game, seat, msg.action);
    if (!r.ok) return host.send(peer, { t: 'err', msg: r.msg });
    publish();
  }
}
function onPeerLeave(peer) {
  if (game) {
    const s = game.seats.find(x => x.owner === peer);
    if (s) { s.was = s.name; s.kind = 'ai'; s.owner = null; s.name = s.name + ' (AI 대행)'; UI.toast(`${s.was} 님의 연결이 끊겨 AI가 대신합니다.`, true); publish(); }
    return;
  }
  const k = lobbySeats.findIndex(s => s.owner === peer);
  if (k >= 0) { lobbySeats[k] = { kind: 'ai' }; pushLobby(); }
}
function startHosted() {
  const list = lobbySeats.filter(s => s.kind !== 'none').map(s => ({ name: s.name, kind: s.kind, owner: s.owner }));
  startGame(list);
}

function setupJoin(code) {
  showSub('joinSetup');
  if (code) $('#joinCode').value = code;
}
function doJoin() {
  const code = ($('#joinCode').value || '').trim().toUpperCase();
  if (code.length !== 5) { $('#joinStatus').textContent = '5자리 방 코드를 입력하세요.'; return; }
  mode = 'client'; $('#joinStatus').textContent = '연결 중…';
  if (client) client.close();
  client = new Client(code, nameVal(), {
    onOpen: () => { $('#joinStatus').textContent = '연결됨! 방장이 시작하기를 기다리는 중…'; sfx('confirm'); },
    onError: m => { $('#joinStatus').textContent = '문제: ' + m; },
    onClose: () => { UI.toast('방장과의 연결이 끊어졌습니다.', true); },
    onMessage: msg => {
      if (msg.t === 'lobby') {
        mySeat = msg.you;
        $('#joinSeats').innerHTML = msg.seats.map((s, i) => `<div class="seat-row"><span class="num">${i + 1}</span><span class="nm">${s.kind === 'none' ? '—' : s.kind === 'ai' ? 'AI 동료' : s.name}${i === msg.you ? ' (나)' : ''}</span><span class="kind ${s.kind === 'none' ? 'open' : s.kind}">${{ human: ic('crown') + ' 방장', remote: ic('wire') + ' 친구', ai: ic('gear') + ' AI', none: '—' }[s.kind]}</span></div>`).join('');
      } else if (msg.t === 'state') {
        mySeat = msg.you;
        if (!$('#game').classList.contains('active')) { enterGame(); }
        if (UI.current() && msg.state.seq < UI.current().seq - 5) { UI.init(session); }
        UI.push(msg.state);
      } else if (msg.t === 'err') UI.toast(msg.msg, true);
      else if (msg.t === 'full') $('#joinStatus').textContent = '문제: ' + msg.msg;
    },
  });
}

// ═════════ 게임 방법 (요약) ═════════
const RULES = `
<h2>${ic('scroll')} 게임 방법 — 3분 요약</h2>
<p>1898년, 화성인이 영국을 침공했습니다. 여러분은 함께 피난하며 <b>프림로즈 힐</b>까지 살아남아야 합니다. <b>모두가 한 팀</b>인 협동 게임이에요.</p>
<div class="rules-step"><span class="n">1</span><div><b>목표</b> — "남은 길" 카드 26장(장소 13 + 화성인 13)을 모두 지나 맨 마지막 <b>프림로즈 힐</b>에 도착하면 승리. 한 명이라도 살아있으면 됩니다.</div></div>
<div class="rules-step"><span class="n">2</span><div><b>카드 4종류</b><br>♠ <b>화성인</b> — 적 · ♥ <b>장소</b> — 쉼터<br>♦ <b>무기</b> — 공격하면 숫자의 <b>2배</b> 피해 · ♣ <b>물건</b> — 숫자만큼 피해<br>J·Q·K는 10으로 치고, A는 특별한 힘이 있어요.</div></div>
<div class="rules-step"><span class="n">3</span><div><b>차례</b> — <b>대장</b>이 다음 길 카드를 1장 뒤집어요. ♥ 장소면 쉬고, ♠ 화성인이면 싸우거나·숨거나·도망칩니다. 끝나면 다음 사람이 대장이 돼요.</div></div>
<div class="rules-step"><span class="n">4</span><div><b>쉼터</b> — 장소의 숫자만큼 행동해요 (그림 카드는 10번, A는 1번). 한 명씩 돌아가며:<br>· <b>보급품 받기</b>: 카드 1장 얻기<br>· <b>버린 카드 되살리기</b>: 버린 카드 1장을 보급품 맨 아래로 (나중에 다시 받을 수 있음)</div></div>
<div class="rules-step"><span class="n">5</span><div><b>싸우기</b> — 화성인 <b>체력 = 숫자×2</b>, <b>공격 = 숫자</b> (J는 11, Q는 12, K는 13).<br>라운드마다 <b>공격 차례</b>인 한 명이 카드 1장을 내서 피해를 줘요.<br>· 체력 이상이면 <b>처치</b>!<br>· 남은 체력과 <b>딱 맞추면</b> 처치 + <b>방패</b> 획득 (누구든 한 번 공격을 막는 데 쓸 수 있음)<br>· 살아남으면 화성인이 <b>모두를 각자</b> 공격! 각자 카드를 버려 그 숫자만큼 막아야 하고, 못 막으면 쓰러져요.<br>· <b>카드 바꾸기</b>: ♣를 버리고 버린 카드 1장을 가져올 수도 있어요 (피해 없음).</div></div>
<div class="rules-step"><span class="n">6</span><div><b>숨기</b> — 싸움 시작 전에만. 보급품 맨 위를 뒤집어 <b>화성인 숫자보다 작으면 성공</b>: 그 카드를 얻고 이번엔 공격받지 않아요. 또 숨으려면 방금 나온 숫자보다 더 작아야 해요. 같거나 크면 들켜서 <b>기습</b>을 당해요.</div></div>
<div class="rules-step"><span class="n">7</span><div><b>도망</b> — 모두 카드 1장씩 버리고 도망쳐요. 화성인은 남은 길 속에 다시 섞여 나중에 또 나타나요. 마지막 화성인에게선 도망칠 수 없어요.</div></div>
<div class="rules-step"><span class="n">8</span><div><b>그림 카드의 힘</b> (공격할 때 발동)<br>J <b>되찾기</b>: 같은 무늬 버린 카드 1장을 다시 손으로 · Q <b>보호막</b>: 이번 화성인 공격 −5 (모두) · K <b>숫자 고르기</b>: 2~10 중 원하는 숫자로 공격 → 딱 맞춤 노리기!</div></div>
<div class="rules-step"><span class="n">9</span><div><b>A 카드</b> — ♠A 전투 기계: 최강의 적 (체력 40 + 살아있는 사람 1명당 10, 공격 20, 숨기 불가) · ♣A 박테리아: 언제든 화성인 체력 절반 · ♦A 썬더 차일드: 20 피해 + 공격 −10</div></div>
<div class="rules-step"><span class="n">10</span><div><b>동료</b> — 처음 만나는 ♥ 그림 카드가 함께 갑니다 (한 명만).<br>Q♥ 아내: 모두 카드 1장 더 들 수 있음, 끝까지 함께하면 좋은 결말 · K♥ 화자: 대장이 다음 길 카드를 미리 봄<br>J♥ 부목사: 짐! 카드 1장 덜 들고, 도망·숨기 불가. 화성인에게 미끼로 남기거나 10♣ 고기 칼로 떠나보낼 수 있어요.</div></div>
<div class="rules-step"><span class="n">11</span><div><b>내 카드는 비밀</b> — 혼자면 최대 7장, 여럿이면 1인당 5장. 친구에게는 "방어 10쯤 돼"처럼 <b>할 수 있는 것만</b> 말해요 (아래 <b>말하기</b> 버튼).</div></div>
<h3>${ic('lantern')} 화면 사용법</h3>
<ul><li>지금 할 일은 가운데 <b>양피지 안내판</b>에 큰 버튼으로 나와요.</li>
<li>공격할 때 <b>금색 테두리 = 딱 맞춤</b>, <b>붉은 테두리 = 처치 가능</b>. "추천 카드 고르기"도 있어요.</li>
<li>막을 때 <b>자동으로 고르기</b>를 누르면 손해가 가장 적게 골라줘요.</li>
<li>카드를 <b>길게 누르면</b> 자세한 설명과 원작 인용이 나와요.</li></ul>
<p class="hint">이 게임은 이기기보다 지기 쉽게 만들어졌어요. 전투 기계를 위해 박테리아와 썬더 차일드를 아껴두세요!</p>`;
function showRules(then) {
  UI.modal(RULES + (then ? `<div class="row" style="justify-content:center"><button class="btn primary big" id="rulesGo">${ic('swords')} 알겠어요, 출발!</button></div>` : ''));
  if (then) $('#rulesGo').onclick = () => { store.set('rulesSeen', true); UI.closeModal(); then(); };
}
const withRules = fn => () => { unlock(); if (!store.get('rulesSeen', false)) showRules(fn); else fn(); };

// ═════════ 말하기 (빠른 대화) ═════════
const EMOTES = ['좋아요!', '위험해요!', '방어 넉넉해요', '방어가 부족해요', '강한 무기 있어요', '딱 맞춤 가능!', '도망쳐요', '숨어요', '박테리아 있어요', '고마워요'];
function renderEmotes() {
  const pop = $('#talkPop');
  pop.innerHTML = EMOTES.map(t => `<button data-emote="${t}">${t}</button>`).join('');
  pop.querySelectorAll('[data-emote]').forEach(b => b.onclick = () => {
    pop.classList.add('hidden');
    const seats = session.mySeats(); if (!seats.length) return;
    const st = UI.current(), p = st && st.pending;
    const seat = p && seats.includes(p.seat) ? p.seat : seats[0];
    session.act(seat, { type: 'chat', text: b.dataset.emote });
  });
  $('#talkBtn').onclick = e => { e.stopPropagation(); sfx('click'); pop.classList.toggle('hidden'); };
  document.addEventListener('click', e => { if (!e.target.closest('#talkPop') && !e.target.closest('#talkBtn')) pop.classList.add('hidden'); });
}

// ═════════ 메뉴 / 소리 ═════════
function showMenu() {
  const p = getPrefs();
  UI.modal(`<h2>${ic('menu')} 메뉴</h2>
   <div class="settings-box"><label>효과음 <input type="range" min="0" max="1" step="0.05" value="${p.sfx}" id="volSfx" style="width:55%"></label>
   <label>배경음 <input type="range" min="0" max="1" step="0.05" value="${p.bgm}" id="volBgm" style="width:55%"></label>
   <div><b style="font-size:14px">배경음악</b><div class="music-picker" id="musicPicker2"></div></div>
   <label>AI 속도<select id="spd"><option value="slow">느리게</option><option value="normal">보통</option><option value="fast">빠르게</option></select></label></div>
   ${mode === 'host' ? `<p class="hint">방 코드 <span class="code">${host?.code || ''}</span> — 연결이 끊긴 친구는 같은 링크로 다시 들어오면 자리로 돌아옵니다.</p>` : ''}
   <div class="row"><button class="btn ghost" id="mRules">${ic('scroll')} 게임 방법</button>${mode !== 'client' ? `<button class="btn" id="mRestart">${ic('recycle')} 새 게임</button>` : ''}<button class="btn danger" id="mLeave">${ic('door')} 처음 화면으로</button></div>`);
  { const r = $('#musicPicker2'); r.innerHTML = musicPickerHTML(); bindMusic(r); }
  $('#volSfx').oninput = e => setPref('sfx', +e.target.value);
  $('#volBgm').oninput = e => setPref('bgm', +e.target.value);
  $('#spd').value = settings.speed; $('#spd').onchange = e => { settings.speed = e.target.value; store.set('settings', settings); };
  $('#mRules').onclick = () => showRules();
  const rs = $('#mRestart'); if (rs) rs.onclick = () => { UI.closeModal(); startGame(lastSeats); };
  $('#mLeave').onclick = () => { UI.closeModal(); leave(); };
}

// ═════════ 시작 ═════════
// 세로 화면에서는 삼각대가 보이도록 타이틀 그림의 보는 영역을 옮깁니다
function fitTitle() {
  const svg = document.querySelector('#titleArt svg'); if (!svg) return;
  const ar = innerWidth / innerHeight;
  if (ar < 1.2) { const h = 900, w = Math.max(420, h * ar); const cx = Math.min(1600 - w / 2, 1120); svg.setAttribute('viewBox', `${cx - w / 2} ${ar < .7 ? 60 : 0} ${w} ${h}`); }
  else svg.setAttribute('viewBox', '0 0 1600 900');
}
function setTitleArt() {
  const port = innerWidth / innerHeight < 1;
  const src = port ? 'assets/title/title_port.webp' : 'assets/title/title_land.webp';
  const el = $('#titleArt');
  if (el.dataset.src !== src) { el.dataset.src = src; el.innerHTML = `<div class="tart" style="background-image:url(${src})"></div><div class="tglow"></div><div class="tsmoke"></div>`; }
}
// 배경음악 고르기 (타이틀·메뉴)
function musicPickerHTML() { return TRACKS.map(([k, n]) => `<button class="mbtn ${getTrack() === k ? 'on' : ''}" data-track="${k}">${n}</button>`).join(''); }
function bindMusic(root) { root.querySelectorAll('[data-track]').forEach(b => b.onclick = e => { e.stopPropagation(); unlock(); setTrack(b.dataset.track); sfx('click'); root.innerHTML = musicPickerHTML(); bindMusic(root); }); }
function renderMusicPicker() { const r = $('#musicPicker'); if (!r) return; r.innerHTML = musicPickerHTML(); bindMusic(r); }
function boot() {
  $('#nameInput').value = myName;
  $('#nameInput').oninput = () => { if (mode === 'host' && lobbySeats[0]) { lobbySeats[0].name = nameVal(); pushLobby(); } };
  setTitleArt(); addEventListener('resize', setTitleArt);
  renderMusicPicker();
  UI.hydrateIcons();
  const firstTouch = () => { unlock(); if (!$('#game').classList.contains('active')) playBgm('menu'); $('#tapMusic').style.visibility = 'hidden'; };
  document.addEventListener('pointerdown', firstTouch, { once: true });
  document.addEventListener('keydown', firstTouch, { once: true });
  $('#btnLocal').onclick = () => { unlock(); sfx('click'); mode = 'local'; showSub('localSetup'); renderLocalSeats(); bindSettings($('#localSetup .settings-box')); };
  $('#addSeat').onclick = () => { if (localSeats.length < 4) localSeats.push('ai'); store.set('localSeats', localSeats); sfx('select'); renderLocalSeats(); };
  $('#removeSeat').onclick = () => { if (localSeats.length > 1) localSeats.pop(); store.set('localSeats', localSeats); sfx('select'); renderLocalSeats(); };
  $('#startLocal').onclick = withRules(() => { sfx('confirm'); startGame(localSeats.map((k, i) => ({ name: i === 0 ? nameVal() : `플레이어 ${i + 1}`, kind: k }))); });
  $('#btnHost').onclick = () => { unlock(); sfx('click'); setupHost(); };
  $('#copyLink').onclick = () => { const v = $('#shareLink').value; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => UI.toast('링크를 복사했습니다!')).catch(() => { $('#shareLink').select(); document.execCommand('copy'); UI.toast('링크를 복사했습니다!'); }); };
  $('#startHost').onclick = withRules(() => { sfx('confirm'); startHosted(); });
  $('#btnJoin').onclick = () => { unlock(); sfx('click'); setupJoin(); };
  $('#doJoin').onclick = withRules(() => doJoin());
  $('#btnRules').onclick = () => { unlock(); showRules(); };
  document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { sfx('click'); if (host) { host.close(); host = null; } if (client) { client.close(); client = null; } mode = null; showSub('mainMenu'); });
  $('#tbMissions').onclick = () => { sfx('click'); UI.showMissions(); };
  $('#tbChron').onclick = () => { sfx('click'); UI.showChronicle(); };
  $('#tbLog').onclick = () => { sfx('click'); UI.showLog(); };
  $('#tbRules').onclick = () => { sfx('click'); showRules(); };
  $('#tbMenu').onclick = () => { sfx('click'); showMenu(); };
  const soundIcon = () => { const m = getPrefs().mute; $('#tbSound').innerHTML = `${ic(m ? 'mute' : 'horn')}<span>${m ? '꺼짐' : '소리'}</span>`; };
  $('#tbSound').onclick = () => { unlock(); const p = getPrefs(); setPref('mute', !p.mute); soundIcon(); if (p.mute) playBgm('road'); };
  soundIcon();
  $('#modalX').onclick = () => UI.closeModal();
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') UI.closeModal(); });
  // 카드 이미지 미리 불러오기
  const ids = []; for (const s of 'SHDC') for (let r = 1; r <= 13; r++) ids.push(s + r);
  setTimeout(() => ids.concat(['back_journey', 'back_stock']).forEach(id => { const im = new Image(); im.src = `assets/cards/${id}.webp`; }), 400);
  const room = new URLSearchParams(location.search).get('room');
  if (room) { mode = 'client'; setupJoin(room.toUpperCase()); }
}
boot();
