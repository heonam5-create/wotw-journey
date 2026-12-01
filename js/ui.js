// 화면 렌더링 · 입력 · 연출
import { card, suitOf, rankOf, coverValue, rankLabel, SUITS, SUIT_LABEL, CHRONICLE, MISSIONS, missionById } from './data.js';
import { limit, canHide, hideChance, canFlee, canSacrifice, curateAboard, strikeDamage, canStrikeWith, wreckValue, spendableCompanion,
  tapOptions, canTap, missionDone, martianStats, alive } from './engine.js';
import { bestCover, bestStrike } from './ai.js';
import { sfx, playBgm, ambience } from './audio.js';

const $ = s => document.querySelector(s);
const wait = ms => new Promise(r => setTimeout(r, ms));
let S = null;            // 세션 (main.js)
let st = null;           // 현재 표시 중인 상태
let lastSeq = 0, queue = [], busy = false;
let sel = { cards: [], wreck: [], companion: false, rally: null, key: '' };
let uiHP = null, uiEnc = null, ghost = null;
let lastView = null;

export function init(session) { S = session; lastSeq = 0; queue = []; busy = false; st = null; uiEnc = null; ghost = null; bindStatic(); }
export const isIdle = () => !busy && queue.length === 0;
export const current = () => st;

// ───────── 카드 HTML ─────────
export function cardHTML(id, o = {}) {
  if (!id || o.back) return `<div class="card back ${o.back === 'journey' ? 'journey' : ''} ${o.cls || ''}"></div>`;
  const c = card(id), s = c.suit, r = c.rank;
  const face = r >= 11, ace = r === 1;
  let stats = '';
  if (s === 'S') { const ms = martianStats(o.st || st || { seats: [{ alive: true }] }, id); stats = `<div class="stats"><span class="h">❤ ${ms.hp}</span><span class="a">⚔ ${ms.atk}</span></div>`; }
  else if (s === 'H') { stats = r <= 10 || r === 1 ? `<div class="stats"><span class="r">휴식 ${r === 1 ? 1 : r}</span></div>` : ''; }
  else if (s === 'D' || s === 'C') {
    if (id === 'C1') stats = `<div class="stats"><span class="d">½ 체력</span></div>`;
    else stats = `<div class="stats"><span class="d">⚔ ${r === 13 ? (s === 'D' ? '4~20' : '2~10') : strikeDamage(id)}</span></div>`;
  }
  const abil = c.ability ? `<div class="abil">${c.ability}</div>` : '';
  return `<div class="card s-${s} ${face ? 'face' : ''} ${ace ? 'ace' : ''} ${o.cls || ''}" data-id="${id}" style="background-image:url(assets/cards/${id}.webp)">
    ${face || ace ? '<div class="shine"></div>' : ''}
    <div class="medal"><b>${rankLabel(r)}</b><i>${SUITS[s]}</i></div>${stats}
    <div class="plate"><div class="ttl">${c.name}<small>${c.en}</small></div>${o.noAbil ? '' : abil}<div class="q">“${c.quote}”</div></div>
    ${o.badge ? `<div class="badge ${o.badgeCls || ''}">${o.badge}</div>` : ''}
    ${o.tapped ? '<div class="tapmark">탭</div>' : ''}
    ${o.info ? `<button class="info" data-info="${id}">i</button>` : ''}
  </div>`;
}

// ───────── 상태 수신 → 연출 큐 ─────────
export function push(state) { queue.push(state); if (!busy) pump(); }
async function pump() {
  busy = true;
  while (queue.length) {
    const next = queue.shift();
    const evs = next.events.filter(e => e.seq > lastSeq);
    const prev = st;
    if (evs.some(e => ['defeat', 'fled', 'curateTaken'].includes(e.type)) && prev && prev.encounter && !next.encounter) ghost = prev.encounter;
    // 새 조우라면 체력 표시는 등장 시점 값
    if (next.encounter && uiEnc !== next.encounter.card) {
      const flipEv = evs.find(e => e.type === 'flip' && e.card === next.encounter.card);
      uiEnc = next.encounter.card; uiHP = flipEv ? flipEv.hp : next.encounter.rem;
    }
    st = next;
    render();
    for (const e of evs) { lastSeq = Math.max(lastSeq, e.seq); await play(e); }
    lastSeq = Math.max(lastSeq, next.seq);
    if (ghost) { ghost = null; renderRoad(); }
    if (st.encounter) { uiHP = st.encounter.rem; updateHP(); }
  }
  busy = false;
  S.onIdle && S.onIdle();
}

// ───────── 시점(누구의 가방을 보여줄지) ─────────
function viewSeat() {
  if (!st) return 0;
  const mine = S.mySeats();
  const p = st.pending;
  if (p && mine.includes(p.seat)) { lastView = p.seat; return p.seat; }
  if (lastView != null && mine.includes(lastView)) return lastView;
  lastView = mine[0] ?? 0; return lastView;
}
const isMine = i => S.mySeats().includes(i);
function myTurn() { const p = st && st.pending; return !!(p && isMine(p.seat) && !st.result); }

// ───────── 렌더 ─────────
export function render() {
  if (!st) return;
  const key = st.pending ? `${st.pending.type}-${st.pending.seat}-${st.pending.need || ''}-${st.seq}` : 'none';
  const pkey = st.pending ? `${st.pending.type}-${st.pending.seat}` : 'none';
  if (sel.key !== pkey) sel = { cards: [], wreck: [], companion: false, rally: null, key: pkey };
  renderTop(); renderParty(); renderPiles(); renderRoad(); renderPrompt(); renderHand(); renderLog();
}

function renderTop() {
  const lead = st.seats[st.lead];
  $('#turnInfo').textContent = `${st.turn}번째 걸음 · 리더 ${lead ? lead.name : ''} · 가방 한도 ${limit(st)}`;
}

function approxCover(s) {
  const v = s.hand.reduce((a, c) => a + coverValue(c), 0);
  if (!v) return '없음';
  return '≈' + Math.max(5, Math.round(v / 5) * 5);
}
function renderParty() {
  const p = st.pending, e = st.encounter;
  $('#party').innerHTML = st.seats.map(s => {
    const act = p && p.seat === s.i;
    const cards = Array.from({ length: limit(st) }, (_, k) => `<i class="${k < s.hand.length ? '' : 'empty'}"></i>`).join('');
    const kind = s.kind === 'ai' ? '🤖 AI' : s.kind === 'remote' ? '🌐 온라인' : '🙂 사람';
    return `<div class="seat ${act ? 'active' : ''} ${s.alive ? '' : 'dead'} ${isMine(s.i) ? 'me' : ''} ${e && e.front === s.i && s.alive ? 'front' : ''}" data-seat="${s.i}">
      <div class="s-top"><div class="s-av">${s.name.slice(0, 1)}</div><div><div class="s-name">${esc(s.name)}</div><div class="s-kind">${kind}${isMine(s.i) ? ' · 나' : ''}</div></div>
      ${st.lead === s.i ? '<span class="s-crown">👑 리더</span>' : ''}</div>
      <div class="s-bot"><span class="s-cards">${cards}</span><span>${s.hand.length}장</span><span title="손패로 막을 수 있는 대략의 방어력">🛡 ${approxCover(s)}</span></div>
    </div>`;
  }).join('');
}

function renderPiles() {
  const j = $('#pileJourney'), sk = $('#pileStock'), w = $('#pileWayside'), wr = $('#pileWreck'), c = $('#pileComp');
  const peek = st.companion === 'H13' && isMine(st.lead) && st.journey.length;
  j.querySelector('.stack').innerHTML = st.journey.length ? (peek ? cardHTML(st.journey[0], { noAbil: true }) : cardHTML(null, { back: 'journey' })) : '<div class="mini-empty"></div>';
  j.querySelector('.cnt').textContent = st.journey.length + '장' + (peek ? ' 👁' : '');
  j.classList.toggle('glow', myTurn() && st.pending.type === 'flip');
  sk.querySelector('.stack').innerHTML = st.stockpile.length ? cardHTML(null, { back: 'stock' }) : '<div class="mini-empty"></div>';
  sk.querySelector('.cnt').textContent = st.stockpile.length + '장';
  w.querySelector('.stack').innerHTML = st.wayside.length ? cardHTML(st.wayside[st.wayside.length - 1], { noAbil: true }) : '<div class="mini-empty"></div>';
  w.querySelector('.cnt').textContent = st.wayside.length + '장';
  wr.querySelector('.stack').innerHTML = st.wreckage.length ? cardHTML(st.wreckage[st.wreckage.length - 1], { noAbil: true, cls: 'wreck' }) : '<div class="mini-empty"></div>';
  wr.querySelector('.cnt').textContent = st.wreckage.length ? '🛡 ' + st.wreckage.map(wreckValue).join('+') : '없음';
  c.querySelector('.stack').innerHTML = st.companion ? cardHTML(st.companion, { noAbil: true }) : '<div class="mini-empty"></div>';
  c.querySelector('.cnt').textContent = st.companion ? card(st.companion).name : '없음';
}

function hpBar(rem, hp) {
  const k = Math.max(0, Math.min(1, rem / hp));
  const ins = 3 + (1 - k) * 94;
  return `<div class="hpwrap"><img src="assets/hud/health_bar_frame.png" alt=""><img class="ghost" src="assets/hud/health_bar_full.png" style="clip-path:inset(0 ${ins}% 0 0)" alt="">
  <img class="fill" src="assets/hud/health_bar_full.png" style="clip-path:inset(0 ${ins}% 0 0)" alt=""><div class="hptxt">${rem} / ${hp}</div></div>`;
}
function updateHP() {
  const e = st.encounter || ghost; if (!e) return;
  const k = Math.max(0, Math.min(1, uiHP / e.hp)); const ins = 3 + (1 - k) * 94;
  const wrap = document.querySelector('#slotEnemy .hpwrap'); if (!wrap) return;
  wrap.querySelector('.fill').style.clipPath = `inset(0 ${ins}% 0 0)`;
  wrap.querySelector('.ghost').style.clipPath = `inset(0 ${ins}% 0 0)`;
  wrap.querySelector('.hptxt').textContent = `${Math.max(0, uiHP)} / ${e.hp}`;
}
function renderRoad() {
  const loc = st.location;
  $('#slotLocation .slot-body').innerHTML = loc ? cardHTML(loc, { info: true, cls: 'big' }) : '<div class="slot-empty">아직 어떤 장소에도<br>도착하지 않았습니다</div>';
  const e = st.encounter || ghost;
  const body = $('#slotEnemy .slot-body');
  $('#vsMark').classList.toggle('on', !!st.encounter);
  if (!e) { body.innerHTML = '<div class="slot-empty">길은 고요합니다…<br>지금은.</div>'; return; }
  const shown = ghost ? e.rem : (uiHP ?? e.rem);
  const amt = Math.max(0, e.atk - e.shelter);
  const fierce = rankOf(e.card) === 1 ? 'fm' : rankOf(e.card) >= 11 ? 'titan' : '';
  body.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;position:relative">${ghost ? '' : `<div class="battlefire ${fierce}"><i></i><i></i><i></i><i></i><i></i></div>`}${cardHTML(e.card, { info: true, cls: 'big ' + (ghost ? '' : 'menace') })}
    ${hpBar(shown, e.hp)}
    <div class="enemy-stats"><span class="chip atk">⚔ 반격 ${amt}${e.shelter ? ` (−${e.shelter})` : ''}</span><span class="chip">라운드 ${e.round}</span>
    ${e.noCounter ? '<span class="chip good">👁 숨는 중 · 반격 없음</span>' : ''}</div></div>`;
}

function renderLog() {
  $('#logList').innerHTML = st.log.slice(-60).map(l => `<div>${esc(l)}</div>`).join('');
  const lp = $('#logPanel'); lp.scrollTop = lp.scrollHeight;
}

// ───────── 프롬프트 (지금 할 일) ─────────
function btn(label, act, cls = '', sub = '', dis = false) {
  return `<button class="btn ${cls}" data-act='${JSON.stringify(act).replace(/'/g, '&#39;')}' ${dis ? 'disabled' : ''}>${label}${sub ? `<span class="sub">${sub}</span>` : ''}</button>`;
}
function renderPrompt() {
  const p = st.pending, T = $('#promptText'), Sb = $('#promptSub'), A = $('#promptActions');
  let t = '', sub = '', acts = '';
  if (st.result) {
    T.innerHTML = st.result.win ? '🌅 프림로즈 힐에 도착했습니다!' : '☠ 여정이 끝났습니다';
    Sb.textContent = st.result.why; A.innerHTML = btn('결과 보기', { ui: 'result' }, 'primary');
    return;
  }
  const who = p ? st.seats[p.seat] : null;
  const mine = p && isMine(p.seat);
  const W = `<span class="who">${who ? esc(who.name) : ''}</span>`;
  const e = st.encounter;
  switch (p && p.type) {
    case 'flip':
      t = mine ? `${W}, 당신이 리더입니다. 여정 카드를 뒤집으세요.` : `${W}이(가) 여정 카드를 뒤집습니다…`;
      sub = `남은 여정 ${st.journey.length}장 · ♥ 장소면 휴식, ♠ 화성인이면 전투`;
      if (mine) acts = btn('🂠 여정 카드 뒤집기', { type: 'flip' }, 'primary big pulse');
      break;
    case 'refuge': {
      const pips = Array.from({ length: p.total }, (_, k) => `<i class="${k < p.total - p.left ? 'used' : ''}"></i>`).join('');
      t = `♥ ${card(st.location).name}에서 휴식 <span class="pips">${pips}</span>`;
      sub = mine ? `${W}의 차례 · 남은 행동 ${p.left}회 (돌아가며 1회씩) · 가방 ${who.hand.length}/${limit(st)}` : `${W}이(가) 휴식 행동을 고르는 중… (남은 ${p.left}회)`;
      if (mine) {
        const full = who.hand.length >= limit(st);
        acts = btn('🎒 보급', { type: 'forage' }, 'primary', full ? '가방이 가득' : !st.stockpile.length ? '비축 더미 없음' : '비축 더미에서 1장', full || !st.stockpile.length)
          + btn('♻ 회수', { ui: 'recover' }, 'green', st.wayside.length ? '길가 → 비축 더미 아래' : '길가가 비었음', !st.wayside.length)
          + btn('넘기기', { type: 'pass' }, '', '다음 사람에게')
          + btn('휴식 끝내기', { type: 'endRefuge' }, 'ghost', '남은 행동 포기');
      }
      break;
    }
    case 'battle': {
      const front = st.seats[e.front];
      t = mine ? `${W}, 리더의 결정: 싸울까, 숨을까, 도망칠까?` : `${W}이(가) 결정하는 중…`;
      sub = e.noCounter ? '👁 숨기 성공! 이번 라운드는 반격이 없습니다 — 공격할 기회!' : `앞장: ${front.name} · 살아남으면 모두 각자 ${Math.max(0, e.atk - e.shelter)} 방어 필요`;
      if (mine) {
        const ch = Math.round(hideChance(st) * 100);
        const hideWhy = rankOf(e.card) === 1 ? '전투 기계에게선 숨을 수 없음' : curateAboard(st) ? '부목사가 소리쳐 들킴' : !e.hideAvailable ? '첫 라운드 시작 전에만' : st.seats[st.lead].hand.length >= limit(st) ? '가방이 가득' : `기준 ${e.threshold} 미만 · 성공 약 ${ch}%`;
        acts = btn('⚔ 싸운다', { type: 'fight' }, 'danger big', `${front.name} 앞장`)
          + btn('👁 숨는다', { type: 'hide' }, 'blue big', hideWhy, !canHide(st))
          + btn('🏃 도망친다', { type: 'flee' }, 'big', canFlee(st) ? '모두 1장씩 버림' : curateAboard(st) ? '부목사 때문에 불가' : !st.journey.length ? '마지막 화성인은 싸워야' : '버릴 카드 없음', !canFlee(st));
        if (curateAboard(st)) acts += btn('✝ 부목사를 내준다', { type: 'sacrifice' }, 'ghost big', canSacrifice(st) ? '모두 1장 + 1명 1장 더' : '불가', !canSacrifice(st));
      }
      break;
    }
    case 'strike': {
      t = mine ? `${W}, 앞장서서 타격할 카드를 고르세요!` : `${W}이(가) 타격을 준비합니다…`;
      sub = `남은 체력 ${e.rem} · 정확히 ${e.rem} 피해 = 직격(잔해 방패 획득) · ♦는 2배`;
      if (mine) {
        const c = sel.cards[0];
        if (!who.hand.some(canStrikeWith)) acts = btn('타격할 카드 없음 — 넘기기', { type: 'pass' }, 'ghost');
        else if (!c) acts = `<span class="hint">가방에서 카드를 누르세요. <b style="color:#8a1a0c">금테=직격</b>, <b style="color:#b3121a">붉은테=처치</b></span>` + btn('💡 추천', { ui: 'suggestStrike' }, 'small');
        else {
          const r = rankOf(c);
          let rallyHTML = '';
          if (r === 13) {
            const cur = sel.rally || 10;
            rallyHTML = `<div class="rally">${Array.from({ length: 9 }, (_, k) => k + 2).map(n => `<button data-rally="${n}" class="${n === cur ? 'on' : ''} ${strikeDamage(c, n) === e.rem ? 'direct' : ''}">${n}</button>`).join('')}</div>`;
          }
          const dmg = strikeDamage(c, r === 13 ? (sel.rally || 10) : null);
          const tag = dmg === e.rem ? ' 💥직격!' : dmg > e.rem ? ' ☠처치' : '';
          acts = rallyHTML + (canStrikeWith(c) ? btn(`⚔ 타격 ${dmg}${tag}`, { type: 'strike', card: c, rally: r === 13 ? (sel.rally || 10) : undefined }, 'danger big pulse') : '');
          if (suitOf(c) === 'C' && r > 1 && st.wayside.length) acts += btn('↺ 재집결', { ui: 'regroup', card: c }, 'green', '피해 없이 길가 카드 1장');
        }
      }
      break;
    }
    case 'retrieve':
      t = mine ? `${card(e && e._pendingDmg ? e._pendingDmg.card : 'D11').name}의 회수: 길가에서 ${SUITS[p.suit]} 1장을 고르세요` : `${W}이(가) 길가에서 카드를 회수합니다…`;
      if (mine) acts = btn('길가에서 고르기', { ui: 'retrieve' }, 'primary') + btn('건너뛰기', { type: 'skip' }, 'ghost');
      break;
    case 'cover': {
      const tot = coverTotal(who);
      t = mine ? `🔥 ${p.why === 'ambush' ? '매복' : '반격'}! ${W}은(는) ${p.need}을(를) 막아야 합니다` : `${W}이(가) ${p.need} 반격을 막는 중…`;
      sub = mine ? '가방 카드(J·Q·K=10, A=1)·잔해·동행으로 합계를 맞추세요. 남는 값은 사라집니다.' : '';
      if (mine) {
        acts = `<span class="sumbox ${tot >= p.need ? 'okk' : ''}">${tot} / ${p.need}</span>`;
        st.wreckage.forEach(w => { acts += `<button class="btn small ${sel.wreck.includes(w) ? 'primary' : ''}" data-wreck="${w}">🛡 잔해 ${wreckValue(w)}</button>`; });
        if (spendableCompanion(st)) acts += `<button class="btn small ${sel.companion ? 'danger' : ''}" data-comp="1">💔 ${card(st.companion).name}(10)</button>`;
        acts += btn('💡 자동 선택', { ui: 'autoCover' }, 'small') + btn('🛡 방어 확정', { ui: 'cover' }, 'blue big', '', tot < p.need);
      }
      break;
    }
    case 'discard':
      t = mine ? `${W}, ${p.why === 'flee' ? '도망치며 잃어버릴' : '부목사와 함께 보낼'} 카드 1장을 고르세요` : `${W}이(가) 카드를 버리는 중…`;
      if (mine) {
        acts = btn('🗑 버리기', { ui: 'discard' }, 'danger', '', !sel.cards.length);
        if (p.why === 'flee' && spendableCompanion(st)) acts += btn(`💔 ${card(st.companion).name} 희생`, { type: 'discard', companion: true }, 'ghost', '동행을 떠나보냄');
      }
      break;
    case 'pickExtra':
      t = mine ? '1장을 더 버릴 사람을 고르세요' : `${W}이(가) 추가로 버릴 사람을 고르는 중…`;
      if (mine) acts = p.cands.map(i => btn(`${st.seats[i].name} (${st.seats[i].hand.length}장)`, { type: 'pickExtra', target: i })).join('');
      break;
  }
  // 무료 행동 (내가 가진 카드)
  for (const i of S.mySeats()) {
    const s = st.seats[i]; if (!s.alive || !p) continue;
    if (e && s.hand.includes('C1') && ['battle', 'strike'].includes(p.type)) acts += btn(`🦠 박테리아 (${s.name})`, { type: 'bacteria', seat: i }, 'green pulse', `체력 ${e.rem}→${Math.floor(e.rem / 2)}`);
    if (curateAboard(st) && !st.settings.pledge && s.hand.includes('C10') && !['cover', 'discard', 'pickExtra', 'retrieve'].includes(p.type)) acts += btn('🔪 고기 칼로 부목사 처리', { type: 'chopper', seat: i }, 'ghost', '무료 행동');
    for (const b of tapOptions(st, i)) { const B = CHRONICLE.find(x => x.id === b); acts += btn(`📜 탭: ${B.name}`, { type: 'tap', beat: b, seat: i }, 'primary pulse', '연대기 +2점'); }
  }
  T.innerHTML = t; Sb.innerHTML = sub; A.innerHTML = acts;
}

function coverTotal(who) {
  let t = sel.cards.reduce((a, c) => a + coverValue(c), 0) + sel.wreck.reduce((a, w) => a + wreckValue(w), 0);
  if (sel.companion) t += 10; return t;
}

// ───────── 손패 ─────────
function renderHand() {
  const v = viewSeat(), s = st.seats[v], p = st.pending;
  $('#handTitle').textContent = `${s.name}의 가방`;
  $('#handInfo').textContent = `${s.hand.length} / ${limit(st)}장${s.alive ? '' : ' · 쓰러짐'}`;
  const mine = p && p.seat === v && isMine(v) && !st.result;
  const e = st.encounter;
  if (!s.hand.length) { $('#hand').innerHTML = `<div class="hand-empty">${s.alive ? '가방이 비었습니다' : '쓰러진 여행자의 가방은 길가에 흩어졌습니다'}</div>`; return; }
  $('#hand').innerHTML = s.hand.map(c => {
    let cls = '', badge = '', bc = '';
    const isSel = sel.cards.includes(c);
    if (mine && p.type === 'strike') {
      if (canStrikeWith(c)) {
        cls = 'selectable';
        const opts = rankOf(c) === 13 ? Array.from({ length: 9 }, (_, k) => strikeDamage(c, k + 2)) : [strikeDamage(c)];
        if (opts.includes(e.rem)) cls += ' direct'; else if (Math.max(...opts) > e.rem) cls += ' kill';
        badge = rankOf(c) === 13 ? `⚔${opts[0]}~${opts[8]}` : '⚔' + opts[0];
      } else cls = 'dim';
    } else if (mine && p.type === 'cover') { cls = 'selectable'; badge = '🛡' + coverValue(c); bc = 'cov'; }
    else if (mine && p.type === 'discard') { cls = 'selectable'; }
    if (isSel) cls += ' sel';
    if (st.tapped.includes(c)) cls += ' tapped';
    return cardHTML(c, { cls, badge, badgeCls: bc, info: true, tapped: st.tapped.includes(c) });
  }).join('');
}

// ───────── 입력 ─────────
let bound = false;
function bindStatic() {
  if (bound) return; bound = true;
  document.addEventListener('click', ev => {
    const info = ev.target.closest('[data-info]');
    if (info) { ev.stopPropagation(); sfx('click'); showDetail(info.dataset.info); return; }
    const b = ev.target.closest('[data-act]');
    if (b && !b.disabled) { sfx('click'); onAct(JSON.parse(b.dataset.act)); return; }
    const r = ev.target.closest('[data-rally]');
    if (r) { sel.rally = +r.dataset.rally; sfx('select'); renderPrompt(); return; }
    const w = ev.target.closest('[data-wreck]');
    if (w) { const id = w.dataset.wreck; sel.wreck = sel.wreck.includes(id) ? sel.wreck.filter(x => x !== id) : [...sel.wreck, id]; sfx('select'); renderPrompt(); return; }
    if (ev.target.closest('[data-comp]')) { sel.companion = !sel.companion; sfx('select'); renderPrompt(); return; }
    const hc = ev.target.closest('#hand .card');
    if (hc && st) { onHandCard(hc.dataset.id); return; }
    if (ev.target.closest('#pileJourney') && st && myTurn() && st.pending.type === 'flip') { onAct({ type: 'flip' }); return; }
    if (ev.target.closest('#pileWayside') && st) { showPile('길가 (버린 카드)', st.wayside); return; }
    if (ev.target.closest('#pileWreck') && st) { showPile('잔해 — 공용 1회용 방패', st.wreckage); return; }
    const sc = ev.target.closest('#slotLocation .card, #slotEnemy .card, #pileComp .card');
    if (sc && sc.dataset.id) { showDetail(sc.dataset.id); return; }
  });
  document.addEventListener('mouseover', ev => { const c = ev.target.closest('#hand .card.selectable'); if (c && c !== lastHover) { lastHover = c; sfx('hover', { vol: .4 }); } });
}
let lastHover = null;

function onHandCard(id) {
  const p = st.pending, v = viewSeat();
  const mine = p && p.seat === v && isMine(v);
  if (!mine) { showDetail(id); return; }
  if (p.type === 'strike') {
    if (!canStrikeWith(id)) { sfx('invalid'); toast('그 카드로는 타격할 수 없습니다.', true); return; }
    sel.cards = sel.cards[0] === id ? [] : [id];
    if (rankOf(id) === 13) { const e = st.encounter; const best = Array.from({ length: 9 }, (_, k) => k + 2).find(n => strikeDamage(id, n) === e.rem); sel.rally = best || 10; }
    sfx('select');
  } else if (p.type === 'cover') {
    sel.cards = sel.cards.includes(id) ? sel.cards.filter(x => x !== id) : [...sel.cards, id]; sfx('select');
  } else if (p.type === 'discard') { sel.cards = sel.cards[0] === id ? [] : [id]; sfx('select'); }
  else { showDetail(id); return; }
  renderHand(); renderPrompt();
}

function onAct(a) {
  const p = st && st.pending;
  const v = viewSeat();
  if (a.ui) {
    switch (a.ui) {
      case 'result': return showResult();
      case 'recover': return pickCards('회수할 카드를 고르세요 (비축 더미 맨 아래로)', st.wayside, id => send(p.seat, { type: 'recover', card: id }));
      case 'retrieve': {
        const pc = st.encounter._pendingDmg?.card;
        return pickCards(`${SUITS[p.suit]} 카드 1장을 가방으로`, st.wayside.filter(w => suitOf(w) === p.suit && w !== pc), id => send(p.seat, { type: 'retrieve', card: id }));
      }
      case 'regroup': return pickCards('재집결: 길가에서 가져올 카드', st.wayside, id => send(p.seat, { type: 'regroup', card: a.card, take: id }));
      case 'autoCover': {
        const c = bestCover(st, p.seat, p.need);
        if (!c) return toast('막을 방법이 없습니다…', true);
        sel.cards = c.cards; sel.wreck = c.wreck; sel.companion = c.companion; sfx('select'); renderHand(); renderPrompt(); return;
      }
      case 'cover': return send(p.seat, { type: 'cover', cards: sel.cards, wreck: sel.wreck, companion: sel.companion });
      case 'discard': return send(p.seat, { type: 'discard', card: sel.cards[0] });
      case 'suggestStrike': {
        const b = bestStrike(st, p.seat);
        if (b.type === 'strike') { sel.cards = [b.card]; sel.rally = b.rally || null; }
        else if (b.type === 'regroup') { sel.cards = [b.card]; }
        sfx('select'); renderHand(); renderPrompt(); return;
      }
    }
    return;
  }
  const seat = a.seat != null ? a.seat : (p ? p.seat : v);
  const act = { ...a }; delete act.seat;
  send(seat, act);
}
function send(seat, action) { S.act(seat, action); }

// ───────── 모달 ─────────
export function modal(html, opts = {}) {
  $('#modalBody').innerHTML = html; $('#modal').classList.remove('hidden');
  $('#modalX').style.display = opts.noClose ? 'none' : '';
}
export function closeModal() { $('#modal').classList.add('hidden'); }
function pickCards(title, ids, cb) {
  if (!ids.length) return toast('고를 카드가 없습니다.', true);
  modal(`<h2>${title}</h2><div class="pick-grid">${ids.map(id => cardHTML(id, { noAbil: true })).join('')}</div>`);
  $('#modalBody').querySelectorAll('.pick-grid .card').forEach(el => el.addEventListener('click', () => { sfx('select'); closeModal(); cb(el.dataset.id); }));
}
function showPile(title, ids) {
  modal(`<h2>${title}</h2>${ids.length ? `<div class="pick-grid">${ids.map(id => cardHTML(id, { noAbil: true })).join('')}</div>` : '<p>비어 있습니다.</p>'}`);
}
export function showDetail(id) {
  const c = card(id);
  let extra = '';
  if (c.suit === 'S') { const m = martianStats(st || { seats: [{ alive: true }] }, id); extra = `<p>체력 <b>${m.hp}</b> · 공격 <b>${m.atk}</b>${rankOf(id) >= 11 && rankOf(id) <= 13 ? ' · 타이탄' : ''}</p>`; }
  else if (c.suit === 'D' || c.suit === 'C') extra = `<p>타격 <b>${id === 'C1' ? '—(무료 행동)' : rankOf(id) === 13 ? '집결 2~10' + (c.suit === 'D' ? ' (×2)' : '') : strikeDamage(id)}</b> · 방어 값 <b>${coverValue(id)}</b></p>`;
  else if (rankOf(id) <= 10 || rankOf(id) === 1) extra = `<p>휴식 행동 <b>${rankOf(id) === 1 ? 1 : rankOf(id)}</b>회</p>`;
  else extra = `<p>휴식 행동 <b>10</b>회 · 첫 그림 카드는 동행으로 합류</p>`;
  modal(`<div class="detail">${cardHTML(id, { cls: 'big' })}<div class="txt"><h2>${rankLabel(c.rank)}${SUITS[c.suit]} ${c.name}</h2>
    <p style="opacity:.7;font-family:var(--en);font-style:italic">${c.en} · ${SUIT_LABEL[c.suit]}</p>${extra}
    ${c.ability ? `<p><b>능력</b> ${c.ability}</p>` : ''}<p style="font-family:var(--serif);font-style:italic">“${c.quote}”</p>
    <p style="font-family:var(--en);font-style:italic;opacity:.6;font-size:13px">“${c.quoteEn}”</p></div></div>`);
}
export function showMissions() {
  if (!st) return;
  const v = viewSeat(), s = st.seats[v];
  if (!st.settings.missions) return modal('<h2>🎯 미션</h2><p>이번 게임은 미션이 꺼져 있습니다.</p>');
  modal(`<h2>🎯 ${esc(s.name)}의 비밀 미션</h2><p class="hint">승리했을 때 완료한 미션 중 <b>최고 2개</b>가 점수가 됩니다. 다른 사람에게는 보이지 않습니다.</p>
   <div class="mlist">${s.missions.map(mid => { const m = missionById(mid); const pts = missionDone(st, v, mid); return `<div class="mitem ${pts ? 'done' : ''}"><span class="ok">${pts ? '✅' : '⬜'}</span><div><b>${m.name}</b><div class="d">${m.desc}</div></div><span class="pts">${m.bonus ? m.pts + '/' + m.bonus : m.pts}점</span></div>`; }).join('')}</div>
   <p class="hint">✅ 표시는 "지금 끝난다면" 기준입니다.</p>`);
}
export function showChronicle() {
  if (!st) return;
  if (!st.settings.chronicle) return modal('<h2>📖 연대기</h2><p>이번 게임은 연대기가 꺼져 있습니다.</p>');
  modal(`<h2>📖 연대기 — 함께 쓰는 이야기</h2><p class="hint">달성한 이야기마다 모두에게 <b>2점</b> (승리 시). "탭"은 조우가 없을 때 해당 카드를 가지고 있으면 버튼이 나타납니다. 탭한 카드는 소모되지 않습니다.</p>
   <div class="mlist">${CHRONICLE.map(b => `<div class="mitem ${st.chronicle[b.id] ? 'done' : ''}"><span class="ok">${st.chronicle[b.id] ? '📜' : b.disabled ? '➖' : '⬜'}</span><div><b>${b.name}</b><div class="d">${b.desc}</div></div><span class="pts">+2</span></div>`).join('')}</div>`);
}
export function showLog() { const lp = $('#logPanel'); lp.classList.toggle('open'); }
export function showResult() {
  const r = st.result; if (!r) return;
  let h = `<div class="endtitle ${r.win ? 'win' : 'lose'}">${r.win ? '🌅 생존 — 프림로즈 힐' : '☠ 문명의 패주'}</div><p class="endq">${esc(r.why)}</p>`;
  if (r.win) {
    const sc = r.score;
    h += `<p class="endq">${sc.ending === 'wife' ? '“화자의 결말 — 당신들은 서로를 찾았다.”' : '“당신은 침묵을 홀로 마주한다.”'}</p>`;
    h += `<div class="score-big">${sc.total}점</div><h3>📖 연대기 ${sc.chronicle}점</h3><h3>🎯 미션</h3><div class="mlist">`;
    for (const pl of sc.players) {
      const s = st.seats[pl.seat];
      h += `<div class="mitem"><div style="flex:1"><b>${esc(s.name)}</b> ${s.alive ? '' : '(쓰러짐)'}<div class="d">${pl.missions.map(m => `${m.pts ? '✅' : '❌'} ${missionById(m.mid).name} ${m.pts ? '+' + m.pts : ''}`).join(' · ') || '미션 없음'}</div></div><span class="pts">${pl.total}점</span></div>`;
    }
    h += '</div>';
  } else h += `<p class="endq" style="margin-top:14px">“여정은 이기는 것보다 지는 일이 더 많도록 만들어졌습니다. 다시 도전하세요.”</p>`;
  h += `<div class="row" style="justify-content:center">${S.canRestart() ? '<button class="btn primary big" id="btnRestart">↻ 다시 하기</button>' : '<span class="hint">방장이 다시 시작할 수 있습니다.</span>'}<button class="btn ghost" id="btnToLobby">로비로</button></div>`;
  modal(h);
  const rb = $('#btnRestart'); if (rb) rb.onclick = () => { closeModal(); S.restart(); };
  $('#btnToLobby').onclick = () => { closeModal(); S.toLobby(); };
}

// ───────── 연출 ─────────
function rectOf(el) { return el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 }; }
function center(el) { const r = rectOf(el); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
const enemyEl = () => document.querySelector('#slotEnemy .card');
const seatEl = i => document.querySelector(`.seat[data-seat="${i}"]`);
const srcEl = i => isMine(i) && viewSeat() === i ? $('#hand') : seatEl(i);
function shake(big) { const g = $('#game'); g.classList.remove('shake', 'shake-big'); void g.offsetWidth; g.classList.add(big ? 'shake-big' : 'shake'); }
function vignette(color = '') { const v = $('#vignette'); v.className = ''; void v.offsetWidth; v.className = 'on ' + color; }
function banner(text, cls = '', small = '') { $('#banner').innerHTML = `<div class="bn ${cls}">${text}${small ? `<small>${small}</small>` : ''}</div>`; }
function fxSprite(name, x, y, size, cls, color, rot = Math.random() * 360) {
  const im = document.createElement('img'); im.src = `assets/fx/${name}.png`; im.className = 'fx ' + cls;
  im.style.cssText = `left:${x}px;top:${y}px;width:${size}px;--r:${rot}deg;filter:drop-shadow(0 0 8px ${color}) drop-shadow(0 0 16px ${color})`;
  $('#fxLayer').appendChild(im); setTimeout(() => im.remove(), 800);
}
function particles(x, y, color, n = 18) {
  for (let k = 0; k < n; k++) {
    const d = document.createElement('div'); d.className = 'particle';
    const a = Math.random() * Math.PI * 2, r = 40 + Math.random() * 90;
    d.style.cssText = `left:${x}px;top:${y}px;background:${color};box-shadow:0 0 8px ${color};--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r}px`;
    $('#fxLayer').appendChild(d); setTimeout(() => d.remove(), 900);
  }
}
function dmgNum(x, y, text, cls = '') { const d = document.createElement('div'); d.className = 'dmgnum ' + cls; d.textContent = text; d.style.left = x + 'px'; d.style.top = y + 'px'; document.body.appendChild(d); setTimeout(() => d.remove(), 1150); }
function floatOn(el, text, color) { if (!el) return; const r = rectOf(el); const d = document.createElement('div'); d.className = 'float-num'; d.style.cssText = `left:${r.left + r.width / 2 - 20}px;top:${r.top}px;color:${color};position:fixed`; d.textContent = text; document.body.appendChild(d); setTimeout(() => d.remove(), 1150); }
function pulseEl(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
async function fly(id, fromEl, toEl, ms = 420, back = false) {
  const a = rectOf(fromEl), b = rectOf(toEl);
  const w = Math.min(110, Math.max(70, b.width * .7 || 90));
  const d = document.createElement('div'); d.className = 'flycard';
  d.innerHTML = back ? cardHTML(null, { back: 'stock' }) : cardHTML(id, { noAbil: true });
  d.firstChild.style.setProperty('--cw', w + 'px');
  d.style.left = (a.left + a.width / 2 - w / 2) + 'px'; d.style.top = (a.top + a.height / 2 - w * .7) + 'px';
  document.body.appendChild(d);
  await wait(16);
  d.style.transition = `transform ${ms}ms cubic-bezier(.4,.1,.3,1),opacity ${ms}ms`;
  d.style.transform = `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) rotate(${(Math.random() - .5) * 30}deg) scale(1.05)`;
  await wait(ms); d.remove();
}
function flameAt(x, y, scale = 1, dur = 1100, delay = 0) {
  const f = document.createElement('div'); f.className = 'flame';
  f.style.cssText = `left:${x - 48}px;top:${y - 170 * scale}px;transform:scale(${scale});transform-origin:50% 100%;animation-delay:0s,${dur - 350}ms;animation-duration:.85s,.35s;animation-delay:${delay}ms,${delay + dur - 350}ms`;
  $('#fxLayer').appendChild(f); setTimeout(() => f.remove(), dur + delay + 50);
}
function burnCard(el, n = 5, dur = 1200) {
  if (!el) return; const r = rectOf(el);
  const sc = Math.max(0.35, Math.min(1.2, r.width / 150));
  for (let k = 0; k < n; k++) flameAt(r.left + r.width * (0.15 + 0.7 * k / Math.max(1, n - 1)), r.bottom - r.height * 0.05, (0.75 + Math.random() * 0.5) * sc, dur, k * 60);
}
function beam(fromEl, toEl, color = '255,140,40') {
  const a = center(fromEl), b = center(toEl);
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) * 180 / Math.PI;
  const d = document.createElement('div'); d.className = 'beam';
  d.style.cssText = `left:${a.x}px;top:${a.y}px;width:${len}px;transform:rotate(${ang}deg);--c:${color}`;
  $('#fxLayer').appendChild(d); setTimeout(() => d.remove(), 650);
}
function dome(el, color = '#7fb4e6') { if (!el) return; const c = center(el); const r = rectOf(el); fxSprite('circle_01', c.x, c.y, Math.max(r.width, r.height) * 1.25, 'dome', color, 0); }
async function hitstop(ms = 90) { document.body.classList.add('hitstop'); await wait(ms); document.body.classList.remove('hitstop'); }
function chatBubble(seat, text) { const el = seatEl(seat); if (!el) return; const b = document.createElement('div'); b.className = 'bubble'; b.textContent = text; el.appendChild(b); setTimeout(() => b.remove(), 2700); }

async function play(e) {
  const E = enemyEl();
  switch (e.type) {
    case 'start': sfx('shuffle'); playBgm('road'); banner('여정의 시작', '', '프림로즈 힐을 향해'); await wait(900); sfx('deal'); await wait(300); break;
    case 'flip': {
      sfx('flip');
      const el = e.kind === 'martian' ? enemyEl() : document.querySelector('#slotLocation .card');
      pulseEl(el, 'flipin');
      if (e.kind === 'martian') {
        const big = rankOf(e.card) === 1, titan = rankOf(e.card) >= 11;
        playBgm('battle'); ambience(true);
        if (el) { el.classList.remove('flipin'); pulseEl(el, 'land'); }
        sfx('warp', { vol: .55 });
        await wait(330);
        sfx(big ? 'boombig' : 'lowboom', { vol: big ? 1 : .8 }); sfx('metal1', { vol: .6 }); shake(big || titan); vignette();
        if (el) { const c = center(el), r = rectOf(el); fxSprite('circle_01', c.x, r.bottom, r.width * 2.2, 'ring', '#ff7a3a', 0); particles(c.x, r.bottom - 10, '#d9a070', 22); }
        await wait(120);
        sfx(big || titan ? 'tripod' : 'alien', { vol: .75 });
        if (big) { sfx('alarm', { vol: .5, delay: 300 }); burnCard(el, 6, 1600); }
        if (big) banner('전투 기계!', '', '숨을 수 없다 — 싸우거나 도망쳐라');
        else if (titan) banner(card(e.card).name, '', `타이탄 · 체력 ${e.hp} / 공격 ${e.atk}`);
        else banner(card(e.card).name, '', `체력 ${e.hp} · 공격 ${e.atk}`);
        await wait(big ? 1300 : 900);
      } else {
        playBgm('road'); ambience(false); await wait(150); sfx('turn', { vol: .7 });
        banner(card(e.card).name, 'gold', e.card === 'H1' ? '목적지 — 프림로즈 힐' : '휴식처');
        await wait(800);
      }
      break;
    }
    case 'forage': sfx('draw'); await fly(e.card, $('#pileStock'), srcEl(e.seat), 380, !isMine(e.seat)); break;
    case 'recover': sfx('slide'); await fly(e.card, $('#pileWayside'), $('#pileStock'), 380); break;
    case 'pass': sfx('pluck', { vol: .5 }); await wait(150); break;
    case 'fight': sfx('clash', { vol: .8 }); banner('싸운다!', '', ''); await wait(600); break;
    case 'hideOk': sfx('static', { vol: .3 }); sfx('step1'); await wait(160); sfx('step2'); if (E) E.classList.add('hidden-fog'); vignette('blue'); banner('들키지 않았다', 'blue', `다음 숨기는 ${e.threshold} 미만이어야`); await fly(e.card, $('#pileStock'), srcEl(e.seat), 420); await wait(450); if (E) E.classList.remove('hidden-fog'); break;
    case 'hideFail': sfx('alien', { vol: .7 }); await wait(250); sfx('zap'); if (E) beam(E, seatEl(st.lead)); sfx('punch2', { delay: 120 }); shake(); vignette(); banner('들켰다 — 매복!', '', '앞장에게 즉시 공격'); await wait(900); break;
    case 'strike': {
      const d = suitOf(e.card) === 'D', thunder = e.card === 'D1';
      sfx('slide', { vol: .6 });
      await fly(e.card, srcEl(e.seat), E || $('#slotEnemy'), 360);
      const c = center(E);
      const st0 = st.encounter || ghost;
      const direct = st0 && uiHP === e.dmg, kill = st0 && e.dmg > uiHP;
      if (e.dmg >= 16 || direct || kill) await hitstop(direct ? 160 : 90);
      if (thunder) { sfx('laserbig'); await wait(120); sfx('boombig'); sfx('lowboom2', { delay: 60 }); }
      else if (d) { sfx('lowboom', { vol: .85 }); sfx('boom', { vol: .7 }); sfx('smetal1', { vol: .7, delay: 40 }); flameAt(c.x - 30, c.y + 40, .9, 900); flameAt(c.x + 30, c.y + 50, .7, 800, 80); }
      else { sfx(Math.random() < .5 ? 'sword1' : 'sword2'); sfx('smetal2', { vol: .7, delay: 30 }); }
      if (e.dmg >= 16) sfx('punch2', { delay: 60 });
      fxSprite(d ? 'spark_01' : 'slash_01', c.x, c.y, 260, d ? 'spark' : 'slash', d ? '#ff8a3a' : '#ffd77a');
      fxSprite(d ? 'circle_01' : 'slash_03', c.x, c.y, 200, d ? 'ring' : 'slash', d ? '#ff5a1a' : '#fff1c8');
      particles(c.x, c.y, d ? '#ffb15a' : '#fff1c8', d ? 26 : 16);
      pulseEl(E, 'hit'); shake(e.dmg >= 16 || thunder);
      dmgNum(c.x, c.y, '-' + e.dmg, direct ? 'direct' : '');
      uiHP = Math.max(0, (uiHP ?? 0) - e.dmg); updateHP();
      if (rankOf(e.card) === 12) { await wait(200); sfx('forcefield'); sfx('heal', { vol: .6 }); vignette('blue'); alive(st).forEach(s => dome(seatEl(s.i))); banner('피난처', 'blue', '이번 라운드 반격 −5'); }
      if (thunder) { await wait(200); alive(st).forEach(s => dome(seatEl(s.i), '#ffd77a')); banner('썬더 차일드!', 'gold', '20 피해 · 반격 −10'); }
      await wait(650);
      break;
    }
    case 'retrieve': sfx('draw'); await fly(e.card, $('#pileWayside'), srcEl(e.seat), 380); break;
    case 'regroup': sfx('slide'); await fly(e.card, srcEl(e.seat), $('#pileWayside'), 320); sfx('draw'); await fly(e.took, $('#pileWayside'), srcEl(e.seat), 320); break;
    case 'noStrike': sfx('invalid'); await wait(300); break;
    case 'hp': uiHP = e.rem; updateHP(); break;
    case 'defeat': {
      const c = center(E);
      sfx('crunchbig'); sfx('death', { delay: 120, vol: .7 }); sfx('flame', { vol: .5, delay: 150 });
      particles(c.x, c.y, '#ff6a3a', 34); fxSprite('circle_01', c.x, c.y, 340, 'ring', '#ffb15a');
      burnCard(E, 6, 1300); await wait(250);
      pulseEl(E, 'dying');
      if (e.direct) { await wait(250); sfx('bell'); sfx('reveal', { delay: 120 }); vignette('gold'); banner('직격!', 'gold', `${card(e.card).name} 격파 · 잔해 방패 ${wreckValue(e.card)}`); }
      else banner('격파!', '', card(e.card).name);
      await wait(1100);
      playBgm('road'); ambience(false);
      break;
    }
    case 'noCounter': await wait(200); break;
    case 'counter': {
      pulseEl(E, 'lunge'); sfx(e.amt >= 12 ? 'heatray2' : 'heatray', { vol: .85 }); await wait(160);
      for (const s of alive(st)) beam(E, seatEl(s.i));
      await wait(140);
      sfx('flame', { vol: .45 }); sfx('lowboom2', { vol: .6 });
      shake(e.amt >= 12); vignette();
      banner(`열선 반격 ${e.amt}!`, '', '모두 각자 막아야 합니다');
      for (const s of alive(st)) { const el = seatEl(s.i), c = center(el), r = rectOf(el); fxSprite('spark_03', c.x, c.y, 140, 'spark', '#ff3a1a'); flameAt(c.x, r.bottom, .55, 900); pulseEl(el, 'hurt'); }
      await wait(800);
      break;
    }
    case 'cover': sfx(e.wreck && e.wreck.length ? 'plate' : 'shield', { vol: .9 }); sfx('forcefield', { vol: .45 }); dome(seatEl(e.seat)); pulseEl(seatEl(e.seat), 'shielded'); floatOn(seatEl(e.seat), '🛡' + e.need, '#9fd0ff'); await wait(420); break;
    case 'fall': sfx('grunt'); sfx('flame', { vol: .6 }); sfx('gameover', { delay: 250, vol: .7 }); burnCard(seatEl(e.seat), 4, 1400); pulseEl(seatEl(e.seat), 'hurt'); vignette(); shake(true); banner(`${st.seats[e.seat].name} 쓰러짐`, '', '가방이 길가에 흩어졌다'); await wait(1300); break;
    case 'round': { const f = st.seats[e.front]; if (f) toast(`라운드 ${e.round} — 앞장: ${f.name}`); await wait(250); break; }
    case 'fleeStart': sfx('run'); banner('도망쳐라!', 'blue', '모두 1장씩 버립니다'); await wait(700); break;
    case 'discard': sfx('place'); if (e.card) await fly(e.card, srcEl(e.seat), $('#pileWayside'), 300); break;
    case 'fled': sfx('run'); sfx('step2', { delay: 150 }); pulseEl(E, 'fleeaway'); banner('탈출!', 'blue', '화성인은 다시 여정 덱 속으로'); await wait(950); playBgm('road'); ambience(false); break;
    case 'sacrificeStart': sfx('question'); await wait(300); break;
    case 'curateTaken': sfx('burn'); sfx('grunt', { delay: 200, rate: 1.2 }); banner('부목사가 끌려갔다', '', '“우리가 무슨 죄를 지었단 말입니까?”'); pulseEl(E, 'fleeaway'); await wait(1200); playBgm('road'); ambience(false); break;
    case 'companionJoin': sfx('relic'); sfx('powerup', { delay: 200, vol: .6 }); vignette('gold'); banner(`${card(e.card).name} 합류`, 'gold', card(e.card).ability); await wait(1200); break;
    case 'companionLeave': sfx('burn'); banner(`${card(e.card).name}이(가) 떠났다`, '', ''); await wait(900); break;
    case 'bacteria': { const c = center(E); sfx('slime'); sfx('potion', { delay: 100 }); sfx('magic', { delay: 250 }); pulseEl(E, 'sick'); vignette('green'); particles(c.x, c.y, '#7dff6a', 34); banner('지구의 박테리아!', 'green', `체력 ${e.before} → ${e.after}`); uiHP = e.after; updateHP(); await wait(1100); break; }
    case 'chopper': sfx('sword1'); sfx('burn', { delay: 200 }); banner('칼날을 돌렸다', '', '부목사가 떠났습니다'); await wait(1100); break;
    case 'chronicle': { const b = CHRONICLE.find(x => x.id === e.beat); sfx('shine'); sfx('achieve', { delay: 100, vol: .7 }); toast(`📜 연대기 달성: 「${b.name}」 +2점`); await wait(500); break; }
    case 'tap': sfx('shine'); await wait(200); break;
    case 'turn': if (isMine(e.lead) && st.pending && st.pending.type === 'flip') { sfx('turn', { vol: .8 }); } await wait(150); break;
    case 'chat': chatBubble(e.seat, e.text); sfx('pluck', { vol: .6 }); break;
    case 'gameOver':
      ambience(false);
      if (e.win) { sfx('win2'); sfx('victory', { delay: 300, vol: .7 }); vignette('gold'); banner('프림로즈 힐', 'gold', '화성인의 몰락을 지켜보았다'); }
      else { sfx('lose2'); sfx('lose', { delay: 300, vol: .6 }); vignette(); banner('여정의 끝', '', '모든 여행자가 쓰러졌다'); }
      playBgm('menu');
      await wait(1800); showResult(); break;
  }
}

export function toast(msg, isErr) { const d = document.createElement('div'); d.className = 'toast' + (isErr ? ' err' : ''); d.textContent = msg; $('#toasts').appendChild(d); setTimeout(() => d.remove(), 2700); if (isErr) sfx('error', { vol: .6 }); }
export function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
