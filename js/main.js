// 로비 · 게임 진행 컨트롤러 (로컬/방장/참가자)
import * as E from './engine.js';
import { aiAction, aiFree } from './ai.js';
import { Host, Client, makeCode } from './net.js';
import * as UI from './ui.js';
import { unlock, sfx, playBgm, setPref, getPrefs } from './audio.js';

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
    hide: ['👁 숨자!', '쉿… 조용히'], flee: ['🏃 도망치자!', '지금은 무리야'], fight: ['⚔ 해보자!', '내가 앞장설게'],
    bacteria: ['🦠 박테리아다!'], sacrifice: ['…미안합니다, 신부님'], chopper: ['🔪 어쩔 수 없었어'], tap: ['📜 이야기를 남기자'],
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
  return `<label>난이도 (가방 한도)<select data-set="limitMod" ${d}><option value="1">쉬움 (+1)</option><option value="0">표준</option><option value="-1">어려움 (−1)</option></select></label>
  <label><span>🎯 비밀 미션<small>각자 3장, 승리 시 최고 2개 점수</small></span><input type="checkbox" data-set="missions" ${d} style="width:auto"></label>
  <label><span>📖 연대기<small>함께 쓰는 12개 이야기 (+2점씩)</small></span><input type="checkbox" data-set="chronicle" ${d} style="width:auto"></label>
  <label><span>⚑ 서약 (고난도)<small>부목사를 만나면 끝까지 데려가야 함</small></span><input type="checkbox" data-set="pledge" ${d} style="width:auto"></label>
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
  $('#localSeats').innerHTML = localSeats.map((k, i) => `<div class="seat-row" data-i="${i}"><span class="num">${i + 1}</span><span class="nm">${i === 0 ? nameVal() : k === 'ai' ? 'AI 동료' : `플레이어 ${i + 1} (같은 기기)`}</span><span class="kind ${k}">${k === 'ai' ? '🤖 AI' : '🙂 사람'}</span></div>`).join('')
    + `<p class="hint">${localSeats.length === 1 ? '혼자: 가방 7장, 시작 4장' : `협동 ${localSeats.length}명: 가방 각 5장, 시작 3장`} · 자리를 누르면 AI ↔ 사람(같은 기기) 전환</p>`;
  $('#localSeats').querySelectorAll('.seat-row').forEach(r => r.onclick = () => { const i = +r.dataset.i; if (!i) return; localSeats[i] = localSeats[i] === 'ai' ? 'human' : 'ai'; store.set('localSeats', localSeats); sfx('select'); renderLocalSeats(); });
}

function pushLobby() {
  renderHostSeats();
  if (host) host.broadcast(peer => ({ t: 'lobby', seats: lobbySeats.map(s => ({ name: s.name, kind: s.kind })), settings, you: lobbySeats.findIndex(s => s.owner === peer) }));
}
function renderHostSeats() {
  $('#hostSeats').innerHTML = lobbySeats.map((s, i) => `<div class="seat-row" data-i="${i}"><span class="num">${i + 1}</span><span class="nm">${s.kind === 'none' ? '(빈 자리 — 사용 안 함)' : s.kind === 'ai' ? 'AI 동료 (참가자가 오면 교체)' : s.name}</span><span class="kind ${s.kind === 'none' ? 'open' : s.kind}">${{ human: '👑 방장', remote: '🌐 참가자', ai: '🤖 AI', none: '—' }[s.kind]}</span></div>`).join('');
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
    onOpen: () => { $('#hostStatus').textContent = '✅ 방이 열렸습니다! 링크를 친구에게 보내세요.'; sfx('confirm'); },
    onError: (msg, retry) => { $('#hostStatus').textContent = '⚠ ' + msg; if (retry) { host.close(); setupHost(); } },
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
    onOpen: () => { $('#joinStatus').textContent = '✅ 연결됨! 방장이 시작하기를 기다리는 중…'; sfx('confirm'); },
    onError: m => { $('#joinStatus').textContent = '⚠ ' + m; },
    onClose: () => { UI.toast('방장과의 연결이 끊어졌습니다.', true); },
    onMessage: msg => {
      if (msg.t === 'lobby') {
        mySeat = msg.you;
        $('#joinSeats').innerHTML = msg.seats.map((s, i) => `<div class="seat-row"><span class="num">${i + 1}</span><span class="nm">${s.kind === 'none' ? '—' : s.kind === 'ai' ? 'AI 동료' : s.name}${i === msg.you ? ' (나)' : ''}</span><span class="kind ${s.kind === 'none' ? 'open' : s.kind}">${{ human: '👑 방장', remote: '🌐 참가자', ai: '🤖 AI', none: '—' }[s.kind]}</span></div>`).join('');
      } else if (msg.t === 'state') {
        mySeat = msg.you;
        if (!$('#game').classList.contains('active')) { enterGame(); }
        if (UI.current() && msg.state.seq < UI.current().seq - 5) { UI.init(session); }
        UI.push(msg.state);
      } else if (msg.t === 'err') UI.toast(msg.msg, true);
      else if (msg.t === 'full') $('#joinStatus').textContent = '⚠ ' + msg.msg;
    },
  });
}

// ═════════ 게임 방법 (요약) ═════════
const RULES = `
<h2>📜 게임 방법 — 3분 요약</h2>
<p>화성인이 런던을 휩쓸었습니다. 여러분은 해안으로 피난하며 <b>프림로즈 힐</b>까지 살아남아야 합니다. <b>모두 협동</b>하는 게임입니다.</p>
<div class="rules-step"><span class="n">1</span><div><b>목표</b> — 여정 덱(♥ 장소 13장 + ♠ 화성인 13장, 맨 아래 A♥ 프림로즈 힐)을 모두 넘기고 한 명이라도 살아남으면 승리. 모든 화성인을 처치해야 합니다.</div></div>
<div class="rules-step"><span class="n">2</span><div><b>카드</b> — ♠ 화성인(적) · ♥ 장소(휴식) · ♦ 인류(무기, 타격 <b>×2</b>) · ♣ 유물(타격 = 숫자). J·Q·K는 10, A는 특수 능력.</div></div>
<div class="rules-step"><span class="n">3</span><div><b>차례</b> — 리더가 여정 카드 1장을 뒤집습니다. ♥면 휴식, ♠면 싸움·숨기·도망 중 선택. 끝나면 리더가 시계방향으로 넘어갑니다.</div></div>
<div class="rules-step"><span class="n">4</span><div><b>휴식</b> — 장소 숫자만큼 행동(그림 카드 10, A 1). 리더부터 돌아가며 1번씩:<br>🎒 <b>보급</b> 비축 더미에서 1장 · ♻ <b>회수</b> 길가(버린 카드) 1장을 비축 더미 맨 아래로. 비축 더미는 다시 섞지 않습니다!</div></div>
<div class="rules-step"><span class="n">5</span><div><b>싸움</b> — 화성인 체력 = 숫자×2, 공격 = 숫자 (J11·Q12·K13). 라운드마다 <b>앞장 1명</b>이 카드 1장으로 타격.<br>
 체력 이상 피해 → 처치. <b>정확히 같으면 직격</b> → 잔해(모두가 쓰는 1회용 방패 = 그 공격력) 획득.<br>
 살아남으면 <b>반격</b>: 모든 여행자가 <b>각자 전액</b>을 카드 버리기/잔해로 막아야 합니다. 못 막으면 쓰러집니다.<br>
 ↺ <b>재집결</b>: ♣를 내고 길가 카드 1장을 가져옴(피해 없음). 다음 라운드 앞장은 시계방향.</div></div>
<div class="rules-step"><span class="n">6</span><div><b>숨기</b> — 첫 라운드 시작 전에만. 비축 더미 맨 위를 공개: 기준(처음엔 화성인 숫자) <b>미만</b>이면 그 카드를 리더 가방에 넣고 이번 라운드 반격 없음. 다시 숨으려면 방금 공개한 숫자 미만이어야 합니다. 같거나 크면 <b>매복</b> — 앞장이 즉시 공격받습니다.</div></div>
<div class="rules-step"><span class="n">7</span><div><b>도망</b> — 라운드 시작 때. 모두 1장씩 버리고, 화성인은 여정 덱에 다시 섞입니다(나중에 다시 만남). 마지막 화성인에게선 도망칠 수 없습니다.</div></div>
<div class="rules-step"><span class="n">8</span><div><b>생존자(그림 카드)</b> — 타격으로 낼 때 능력 발동:<br>J <b>회수</b>: 같은 무늬 길가 카드 1장 · Q <b>피난처</b>: 그 라운드 반격 −5(모두) · K <b>집결</b>: 2~10 중 원하는 숫자로 (직격 노리기!)</div></div>
<div class="rules-step"><span class="n">9</span><div><b>에이스</b> — A♠ 전투 기계: 체력 40(+10/추가 생존자), 공격 20, 숨기 불가 · A♣ 박테리아: 무료, 남은 체력 절반 · A♦ 썬더 차일드: 고정 20 피해 + 반격 −10</div></div>
<div class="rules-step"><span class="n">10</span><div><b>동행</b> — 처음 만나는 ♥ 그림 카드가 휴식 후 합류(1명).<br>Q♥ 아내: 가방 +1, 끝까지 함께하면 좋은 결말 · K♥ 화자: 리더가 다음 여정 카드를 엿봄 · 둘 다 10으로 소모 가능<br>J♥ 부목사: 가방 −1, 도망·숨기 불가! 떼어내기: 화성인에게 내주기(모두 1장 + 한 명 1장 더) 또는 10♣ 고기 칼(무료)</div></div>
<div class="rules-step"><span class="n">11</span><div><b>가방</b> — 혼자 7장 / 협동 각 5장. 가방은 비밀! 동료에게는 "방어 10쯤 가능"처럼 <b>할 수 있는 것만</b> 말하세요 (아래 빠른 대화 버튼).</div></div>
<div class="rules-step"><span class="n">12</span><div><b>미션 & 연대기</b>(선택) — 비밀 미션 3장 중 최고 2개 + 함께 쓰는 이야기 12개(각 2점). 승리했을 때만 점수.</div></div>
<h3>💡 화면 사용법</h3>
<ul><li>지금 할 일은 가운데 <b>양피지 안내창</b>에 큰 버튼으로 나옵니다.</li>
<li>타격할 때 카드의 <b>금테 = 직격</b>, <b>붉은테 = 처치 가능</b>. 💡추천 버튼도 있어요.</li>
<li>방어할 때 <b>💡 자동 선택</b>을 누르면 가장 손해가 적은 조합을 골라줍니다.</li>
<li>카드의 <b>i</b> 버튼으로 자세한 설명과 원작 인용을 볼 수 있습니다.</li></ul>
<p class="hint">이 게임은 이기는 것보다 지는 일이 더 많도록 만들어졌습니다. 전투 기계를 위해 박테리아와 썬더 차일드를 아껴두세요!</p>`;
function showRules(then) {
  UI.modal(RULES + (then ? '<div class="row" style="justify-content:center"><button class="btn primary big" id="rulesGo">알겠습니다, 출발! ⚔</button></div>' : ''));
  if (then) $('#rulesGo').onclick = () => { store.set('rulesSeen', true); UI.closeModal(); then(); };
}
const withRules = fn => () => { unlock(); if (!store.get('rulesSeen', false)) showRules(fn); else fn(); };

// ═════════ 빠른 대화 ═════════
const EMOTES = ['👍 좋아!', '😱 위험해!', '🛡 방어 넉넉해', '🆘 방어 부족해', '⚔ 강한 무기 있어', '🎯 직격 가능!', '🏃 도망치자', '👁 숨자', '🙏 고마워'];
function renderEmotes() {
  $('#emotes').innerHTML = EMOTES.map(t => `<button data-emote="${t}">${t}</button>`).join('');
  $('#emotes').querySelectorAll('[data-emote]').forEach(b => b.onclick = () => { const seats = session.mySeats(); if (!seats.length) return; const st = UI.current(); const p = st && st.pending; const seat = p && seats.includes(p.seat) ? p.seat : seats[0]; session.act(seat, { type: 'chat', text: b.dataset.emote }); });
}

// ═════════ 메뉴 / 소리 ═════════
function showMenu() {
  const p = getPrefs();
  UI.modal(`<h2>☰ 메뉴</h2>
   <div class="settings-box"><label>효과음 <input type="range" min="0" max="1" step="0.05" value="${p.sfx}" id="volSfx" style="width:55%"></label>
   <label>배경음 <input type="range" min="0" max="1" step="0.05" value="${p.bgm}" id="volBgm" style="width:55%"></label>
   <label>AI 속도<select id="spd"><option value="slow">느리게</option><option value="normal">보통</option><option value="fast">빠르게</option></select></label></div>
   ${mode === 'host' ? `<p class="hint">방 코드 <span class="code">${host?.code || ''}</span> — 연결이 끊긴 친구는 같은 링크로 다시 들어오면 자리로 돌아옵니다.</p>` : ''}
   <div class="row"><button class="btn ghost" id="mRules">📜 게임 방법</button>${mode !== 'client' ? '<button class="btn" id="mRestart">↻ 새 게임</button>' : ''}<button class="btn danger" id="mLeave">로비로 나가기</button></div>`);
  $('#volSfx').oninput = e => setPref('sfx', +e.target.value);
  $('#volBgm').oninput = e => setPref('bgm', +e.target.value);
  $('#spd').value = settings.speed; $('#spd').onchange = e => { settings.speed = e.target.value; store.set('settings', settings); };
  $('#mRules').onclick = () => showRules();
  const rs = $('#mRestart'); if (rs) rs.onclick = () => { UI.closeModal(); startGame(lastSeats); };
  $('#mLeave').onclick = () => { UI.closeModal(); leave(); };
}

// ═════════ 시작 ═════════
function boot() {
  $('#nameInput').value = myName;
  $('#nameInput').oninput = () => { if (mode === 'host' && lobbySeats[0]) { lobbySeats[0].name = nameVal(); pushLobby(); } };
  document.addEventListener('pointerdown', () => { unlock(); if (!$('#game').classList.contains('active')) playBgm('menu'); }, { once: true });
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
  $('#tbSound').onclick = () => { const p = getPrefs(); setPref('mute', !p.mute); $('#tbSound').textContent = !p.mute ? '🔇' : '🔊'; };
  $('#tbSound').textContent = getPrefs().mute ? '🔇' : '🔊';
  $('#modalX').onclick = () => UI.closeModal();
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') UI.closeModal(); });
  // 카드 이미지 미리 불러오기
  const ids = []; for (const s of 'SHDC') for (let r = 1; r <= 13; r++) ids.push(s + r);
  setTimeout(() => ids.concat(['back_journey', 'back_stock']).forEach(id => { const im = new Image(); im.src = `assets/cards/${id}.webp`; }), 400);
  const room = new URLSearchParams(location.search).get('room');
  if (room) { mode = 'client'; setupJoin(room.toUpperCase()); }
}
boot();
