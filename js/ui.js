// 화면 렌더링 · 입력 · 연출
import { card, suitOf, rankOf, coverValue, rankLabel, SUITS, SUIT_LABEL, CHRONICLE, missionById } from './data.js';
import { limit, canHide, hideChance, canFlee, canSacrifice, curateAboard, strikeDamage, canStrikeWith, wreckValue, spendableCompanion,
  tapOptions, missionDone, martianStats, alive } from './engine.js';
import { bestCover, bestStrike } from './ai.js';
import { sfx, playBgm, ambience } from './audio.js';
import { ic } from './icons.js';

const $ = s => document.querySelector(s);
const wait = ms => new Promise(r => setTimeout(r, ms));
let S = null, st = null;
let lastSeq = 0, queue = [], busy = false;
let sel = { cards: [], wreck: [], companion: false, rally: null, key: '' };
let uiHP = null, uiEnc = null, ghost = null, lastView = null;

export function init(session) { S = session; lastSeq = 0; queue = []; busy = false; st = null; uiEnc = null; ghost = null; bindStatic(); }
export const isIdle = () => !busy && queue.length === 0;
export const current = () => st;
export function hydrateIcons(root = document) { root.querySelectorAll('[data-ic]').forEach(el => { if (!el.firstChild) el.innerHTML = ic(el.dataset.ic); }); }

// ───────── 카드 ─────────
export function cardHTML(id, o = {}) {
  if (!id || o.back) return `<div class="card back ${o.back === 'journey' ? 'journey' : ''} ${o.cls || ''}"></div>`;
  const c = card(id), s = c.suit, r = c.rank, face = r >= 11, ace = r === 1;
  let stats = '';
  if (s === 'S') { const ms = martianStats(o.st || st || { seats: [{ alive: true }] }, id); stats = `<span class="h">체력 ${ms.hp}</span><span class="a">공격 ${ms.atk}</span>`; }
  else if (s === 'H') stats = r <= 10 || r === 1 ? `<span class="r">쉼터 ${r === 1 ? 1 : r}</span>` : '';
  else if (id === 'C1') stats = `<span class="d">체력 ½</span>`;
  else stats = `<span class="d">피해 ${r === 13 ? (s === 'D' ? '4~20' : '2~10') : strikeDamage(id)}</span>`;
  return `<div class="card s-${s} ${face ? 'face' : ''} ${ace ? 'ace' : ''} ${o.cls || ''}" data-id="${id}" style="background-image:url(assets/cards/${id}.webp)">
    ${face || ace ? '<div class="shine"></div>' : ''}
    <div class="medal"><b>${rankLabel(r)}</b><i>${SUITS[s]}</i></div>${stats && !o.badge ? `<div class="stats">${stats}</div>` : ''}
    <div class="plate"><div class="ttl">${c.name}<small>${c.en}</small></div>${c.ability && !o.noAbil ? `<div class="abil">${c.ability}</div>` : ''}<div class="q">“${c.quote}”</div></div>
    ${o.badge ? `<div class="badge ${o.badgeCls || ''}">${o.badge}</div>` : ''}${o.tapped ? '<div class="tapmark">업적 사용</div>' : ''}
  </div>`;
}

// ───────── 상태 → 연출 큐 ─────────
export function push(state) { queue.push(state); if (!busy) pump(); }
async function pump() {
  busy = true;
  while (queue.length) {
    const next = queue.shift();
    const evs = next.events.filter(e => e.seq > lastSeq);
    const prev = st;
    if (evs.some(e => ['defeat', 'fled', 'curateTaken'].includes(e.type)) && prev && prev.encounter && !next.encounter) ghost = prev.encounter;
    if (next.encounter && uiEnc !== next.encounter.card) {
      const fe = evs.find(e => e.type === 'flip' && e.card === next.encounter.card);
      uiEnc = next.encounter.card; uiHP = fe ? fe.hp : next.encounter.rem;
    }
    st = next; render();
    for (const e of evs) { lastSeq = Math.max(lastSeq, e.seq); try { await play(e); } catch (err) { console.warn(err); } }
    lastSeq = Math.max(lastSeq, next.seq);
    if (ghost) { ghost = null; renderRoad(); fit(); }
    if (st.encounter) { uiHP = st.encounter.rem; updateHP(); }
  }
  busy = false;
  S.onIdle && S.onIdle();
}

function viewSeat() {
  if (!st) return 0;
  const mine = S.mySeats(), p = st.pending;
  if (p && mine.includes(p.seat)) { lastView = p.seat; return p.seat; }
  if (lastView != null && mine.includes(lastView)) return lastView;
  lastView = mine[0] ?? 0; return lastView;
}
const isMine = i => S.mySeats().includes(i);
const myTurn = () => { const p = st && st.pending; return !!(p && isMine(p.seat) && !st.result); };

// ───────── 크기 맞춤 (겹침 방지) ─────────
export function fit() {
  const road = $('#road'); if (!road || !st) return;
  const r = road.getBoundingClientRect();
  const extra = st.encounter || ghost ? 72 : 22;
  const byH = (r.height - extra) / 1.4, byW = (r.width - 40) / 2.15;
  const cw = Math.max(70, Math.min(byH, byW, 210));
  document.documentElement.style.setProperty('--cwBig', Math.floor(cw) + 'px');
  const hand = $('#hand'); const n = Math.max(4, hand.querySelectorAll('.card').length);
  const hw = hand.getBoundingClientRect().width - 8;
  const maxH = innerHeight < 700 ? 104 : 124;
  const hcw = Math.max(66, Math.min(maxH, (hw - (n - 1) * 6) / n));
  document.documentElement.style.setProperty('--cw', Math.floor(hcw) + 'px');
}
addEventListener('resize', () => fit());

// ───────── 렌더 ─────────
export function render() {
  if (!st) return;
  const pkey = st.pending ? `${st.pending.type}-${st.pending.seat}` : 'none';
  if (sel.key !== pkey) sel = { cards: [], wreck: [], companion: false, rally: null, key: pkey };
  renderTop(); renderParty(); renderPiles(); renderRoad(); renderPrompt(); renderHand(); renderLog();
  hydrateIcons($('#game'));
  fit();
}
function renderTop() {
  const lead = st.seats[st.lead];
  $('#turnInfo').textContent = `${st.turn}번째 차례 · 대장 ${lead ? lead.name : ''} · 1인당 최대 ${limit(st)}장`;
}
function approxCover(s) { const v = s.hand.reduce((a, c) => a + coverValue(c), 0); return v ? '약 ' + Math.max(5, Math.round(v / 5) * 5) : '없음'; }
function renderParty() {
  const p = st.pending, e = st.encounter;
  $('#party').innerHTML = st.seats.map(s => {
    const act = p && p.seat === s.i;
    const cards = Array.from({ length: limit(st) }, (_, k) => `<i class="${k < s.hand.length ? '' : 'empty'}"></i>`).join('');
    const kind = s.kind === 'ai' ? `${ic('gear')} AI` : s.kind === 'remote' ? `${ic('wire')} 온라인` : `${ic('hat')} 사람`;
    const tags = (st.lead === s.i ? `<span class="tag2 lead">${ic('crown')} 대장</span>` : '') + (e && e.front === s.i && s.alive ? `<span class="tag2 front">${ic('swords')} 공격 차례</span>` : '') + (s.alive ? '' : `<span class="tag2 dead">${ic('skull')} 쓰러짐</span>`);
    return `<div class="seat ${act ? 'active' : ''} ${s.alive ? '' : 'dead'} ${isMine(s.i) ? 'me' : ''}" data-seat="${s.i}">
      <div class="s-top"><div class="s-av">${esc(s.name.slice(0, 1))}</div><div class="s-id"><div class="s-name">${esc(s.name)}${isMine(s.i) ? ' (나)' : ''}</div><div class="s-kind">${kind}</div></div></div>
      ${tags ? `<div class="s-tags">${tags}</div>` : ''}
      <div class="s-bot"><span class="s-cards">${cards}</span><span>${ic('flip')}${s.hand.length}장</span><span title="손에 든 카드로 막을 수 있는 양">${ic('shield')}${approxCover(s)}</span></div>
    </div>`;
  }).join('');
}
function thumb(el, id, back) {
  const t = el.querySelector('.thumb');
  if (!id && !back) { t.className = 'thumb none'; t.style.backgroundImage = ''; return; }
  t.className = 'thumb'; t.style.backgroundImage = `url(assets/cards/${back || id}.webp)`;
}
function renderPiles() {
  const j = $('#pileJourney'), sk = $('#pileStock'), w = $('#pileWayside'), wr = $('#pileWreck'), c = $('#pileComp');
  const peek = st.companion === 'H13' && isMine(st.lead) && st.journey.length;
  thumb(j, peek ? st.journey[0] : null, st.journey.length && !peek ? 'back_journey' : null);
  j.querySelector('.cnt').textContent = st.journey.length + '장' + (peek ? ' (미리 봄)' : '');
  j.classList.toggle('glow', myTurn() && st.pending.type === 'flip');
  thumb(sk, null, st.stockpile.length ? 'back_stock' : null); sk.querySelector('.cnt').textContent = st.stockpile.length + '장';
  thumb(w, st.wayside[st.wayside.length - 1]); w.querySelector('.cnt').textContent = st.wayside.length + '장';
  thumb(wr, st.wreckage[st.wreckage.length - 1]); wr.querySelector('.cnt').textContent = st.wreckage.length ? st.wreckage.map(wreckValue).join('+') : '없음';
  thumb(c, st.companion); c.querySelector('.cnt').textContent = st.companion ? card(st.companion).name : '없음';
}
function hpBar(rem, hp) {
  const ins = 3 + (1 - Math.max(0, Math.min(1, rem / hp))) * 94;
  return `<div class="hpwrap"><img src="assets/hud/health_bar_frame.png" alt=""><img class="ghost" src="assets/hud/health_bar_full.png" style="clip-path:inset(0 ${ins}% 0 0)" alt="">
  <img class="fill" src="assets/hud/health_bar_full.png" style="clip-path:inset(0 ${ins}% 0 0)" alt=""><div class="hptxt">체력 ${rem} / ${hp}</div></div>`;
}
function updateHP() {
  const e = st.encounter || ghost; if (!e) return;
  const ins = 3 + (1 - Math.max(0, Math.min(1, uiHP / e.hp))) * 94;
  const wrap = document.querySelector('#slotEnemy .hpwrap'); if (!wrap) return;
  wrap.querySelector('.fill').style.clipPath = `inset(0 ${ins}% 0 0)`;
  wrap.querySelector('.ghost').style.clipPath = `inset(0 ${ins}% 0 0)`;
  wrap.querySelector('.hptxt').textContent = `체력 ${Math.max(0, uiHP)} / ${e.hp}`;
}
function renderRoad() {
  const loc = st.location;
  $('#slotLocation .slot-body').innerHTML = loc ? cardHTML(loc, { cls: 'big' }) : '<div class="slot-empty">아직 출발 전입니다</div>';
  const e = st.encounter || ghost, body = $('#slotEnemy .slot-body');
  $('#vsMark').classList.toggle('on', !!st.encounter);
  $('#slotEnemy').classList.toggle('hidden', !e && innerWidth < 760);
  $('#slotLocation').classList.toggle('hidden', !loc && !!e && innerWidth < 760);
  $('#vsMark').classList.toggle('hidden', !e && innerWidth < 760);
  if (!e) { body.innerHTML = '<div class="slot-empty">길은 고요합니다…<br>지금은.</div>'; return; }
  const shown = ghost ? e.rem : (uiHP ?? e.rem), amt = Math.max(0, e.atk - e.shelter);
  const fierce = rankOf(e.card) === 1 ? 'fm' : rankOf(e.card) >= 11 ? 'titan' : '';
  body.innerHTML = `<div class="enemy-wrap">${ghost ? '' : `<div class="battlefire ${fierce}"><i></i><i></i><i></i><i></i><i></i></div>`}${cardHTML(e.card, { cls: 'big ' + (ghost ? '' : 'menace') })}
    ${hpBar(shown, e.hp)}
    <div class="enemy-stats"><span class="chip atk">${ic('fire')} 공격 ${amt}${e.shelter ? ` (−${e.shelter})` : ''}</span>${e.noCounter ? `<span class="chip good">${ic('eye')} 숨는 중</span>` : `<span class="chip">${e.round}라운드</span>`}</div></div>`;
}
function renderLog() {
  $('#logList').innerHTML = st.log.slice(-60).map(l => `<div>${esc(l)}</div>`).join('');
  const lp = $('#logPanel'); lp.scrollTop = lp.scrollHeight;
}

// ───────── 안내판 ─────────
function btn(label, act, cls = '', sub = '', dis = false, icon = '') {
  return `<button class="btn ${cls}" data-act='${JSON.stringify(act).replace(/'/g, '&#39;')}' ${dis ? 'disabled' : ''}>${icon ? ic(icon) : ''}<span class="lbl">${label}${sub ? `<span class="sub">${sub}</span>` : ''}</span></button>`;
}
function renderPrompt() {
  const p = st.pending, T = $('#promptText'), Sb = $('#promptSub'), A = $('#promptActions'), F = $('#freeActions');
  let t = '', sub = '', acts = '', free = '';
  if (st.result) {
    T.innerHTML = st.result.win ? '프림로즈 힐에 도착했습니다!' : '여정이 끝났습니다';
    Sb.textContent = st.result.why; A.innerHTML = btn('결과 보기', { ui: 'result' }, 'primary big', '', false, 'star'); F.innerHTML = ''; return;
  }
  const who = p ? st.seats[p.seat] : null, mine = p && isMine(p.seat), e = st.encounter;
  const W = `<span class="who">${who ? esc(who.name) : ''}</span>`;
  switch (p && p.type) {
    case 'flip':
      t = mine ? `${W}님이 대장입니다. 다음 길 카드를 뒤집으세요!` : `${W}님이 다음 길 카드를 뒤집습니다…`;
      sub = `남은 길 ${st.journey.length}장 · ♥ 장소가 나오면 쉬고, ♠ 화성인이 나오면 싸워요`;
      if (mine) acts = btn('길 카드 뒤집기', { type: 'flip' }, 'primary big pulse', '', false, 'flip');
      break;
    case 'refuge': {
      const pips = Array.from({ length: p.total }, (_, k) => `<i class="${k < p.total - p.left ? 'used' : ''}"></i>`).join('');
      t = `${card(st.location).name}에서 쉬는 중 <span class="pips">${pips}</span>`;
      sub = mine ? `${W}님 차례 · 남은 행동 ${p.left}번 (한 명씩 돌아가며) · 내 카드 ${who.hand.length}/${limit(st)}장` : `${W}님이 할 일을 고르는 중… (남은 행동 ${p.left}번)`;
      if (mine) {
        const full = who.hand.length >= limit(st);
        acts = btn('보급품 받기', { type: 'forage' }, 'primary', full ? '손이 가득 찼어요' : !st.stockpile.length ? '보급품이 없어요' : '카드 1장 얻기', full || !st.stockpile.length, 'crate')
          + btn('버린 카드 되살리기', { ui: 'recover' }, 'green', st.wayside.length ? '보급품 맨 아래로' : '버린 카드 없음', !st.wayside.length, 'recycle')
          + btn('다음 사람', { type: 'pass' }, '', '이번엔 안 해요', false, 'next')
          + btn('쉼터 떠나기', { type: 'endRefuge' }, 'ghost', '남은 행동 버림', false, 'door');
      }
      break;
    }
    case 'battle': {
      const front = st.seats[e.front], amt = Math.max(0, e.atk - e.shelter);
      t = mine ? `${W}님, 대장으로서 결정하세요. 싸울까요, 숨을까요, 도망칠까요?` : `${W}님(대장)이 결정하는 중…`;
      sub = e.noCounter ? '숨기 성공! 이번 라운드는 화성인이 공격하지 못해요 — 공격할 기회!' : `이번 공격 차례: ${front.name} · 화성인이 살아남으면 모두 각자 ${amt}만큼 막아야 해요`;
      if (mine) {
        const ch = Math.round(hideChance(st) * 100);
        const hideWhy = rankOf(e.card) === 1 ? '전투 기계에게선 못 숨어요' : curateAboard(st) ? '부목사 때문에 들켜요' : !e.hideAvailable ? '싸움 시작 전에만 가능' : st.seats[st.lead].hand.length >= limit(st) ? '손이 가득 찼어요' : `${e.threshold}보다 작은 카드면 성공 · 약 ${ch}%`;
        acts = btn('싸운다', { type: 'fight' }, 'danger big', `${front.name}님이 공격`, false, 'swords')
          + btn('숨는다', { type: 'hide' }, 'blue big', hideWhy, !canHide(st), 'eye')
          + btn('도망친다', { type: 'flee' }, 'big', canFlee(st) ? '모두 카드 1장씩 잃음' : curateAboard(st) ? '부목사 때문에 불가' : !st.journey.length ? '마지막 화성인은 싸워야 해요' : '버릴 카드가 없어요', !canFlee(st), 'run');
        if (curateAboard(st)) acts += btn('부목사를 미끼로', { type: 'sacrifice' }, 'ghost big', canSacrifice(st) ? '모두 1장 + 한 명 1장 더' : '지금은 불가', !canSacrifice(st), 'cross');
      }
      break;
    }
    case 'strike': {
      t = mine ? `${W}님 공격 차례! 낼 카드를 고르세요` : `${W}님이 공격을 준비합니다…`;
      sub = `화성인 남은 체력 ${e.rem} · 피해가 딱 ${e.rem}이면 처치 + 방패 획득 · ♦ 카드는 숫자×2`;
      if (mine) {
        const c = sel.cards[0];
        if (!who.hand.some(canStrikeWith)) acts = btn('낼 카드가 없어요 — 넘기기', { type: 'pass' }, 'ghost', '', false, 'next');
        else if (!c) acts = `<div class="legend"><span><b class="g">금색 테두리</b> = 딱 맞춤(방패 획득)</span><span><b class="r">붉은 테두리</b> = 처치 가능</span></div>` + btn('추천 카드 고르기', { ui: 'suggestStrike' }, 'small', '', false, 'lantern');
        else {
          const r = rankOf(c);
          let rally = '';
          if (r === 13) { const cur = sel.rally || 10; rally = `<div class="rally">${Array.from({ length: 9 }, (_, k) => k + 2).map(n => `<button data-rally="${n}" class="${n === cur ? 'on' : ''} ${strikeDamage(c, n) === e.rem ? 'direct' : ''}">${n}</button>`).join('')}</div>`; }
          const dmg = strikeDamage(c, r === 13 ? (sel.rally || 10) : null);
          const tag = dmg === e.rem ? ' — 딱 맞춤!' : dmg > e.rem ? ' — 처치!' : '';
          acts = (r === 13 ? `<div class="legend">숫자를 골라 피해를 조절하세요</div>` : '') + rally + (canStrikeWith(c) ? btn(`공격! 피해 ${dmg}${tag}`, { type: 'strike', card: c, rally: r === 13 ? (sel.rally || 10) : undefined }, 'danger big pulse', '', false, 'swords') : '');
          if (suitOf(c) === 'C' && r > 1 && st.wayside.length) acts += btn('카드 바꾸기', { ui: 'regroup', card: c }, 'green', '피해 없이 버린 카드 1장 가져오기', false, 'recycle');
        }
      }
      break;
    }
    case 'retrieve':
      t = mine ? `되찾기: 버린 카드 중 ${SUITS[p.suit]} 1장을 다시 가져오세요` : `${W}님이 버린 카드를 되찾는 중…`;
      if (mine) acts = btn('버린 카드에서 고르기', { ui: 'retrieve' }, 'primary', '', false, 'recycle') + btn('안 가져오기', { type: 'skip' }, 'ghost', '', false, 'next');
      break;
    case 'cover': {
      const tot = coverTotal();
      t = mine ? `${p.why === 'ambush' ? '기습 공격!' : '화성인의 공격!'} ${W}님은 ${p.need}만큼 막아야 해요` : `${W}님이 ${p.need}의 공격을 막는 중…`;
      sub = mine ? '버릴 카드를 골라 합계를 맞추세요 (J·Q·K는 10, A는 1). 남는 숫자는 사라져요. 못 막으면 쓰러집니다!' : '';
      if (mine) {
        acts = `<span class="sumbox ${tot >= p.need ? 'okk' : ''}">${ic('shield')} ${tot} / ${p.need}</span>`;
        st.wreckage.forEach(w => { acts += `<button class="btn small ${sel.wreck.includes(w) ? 'primary' : ''}" data-wreck="${w}">${ic('shield')} 방패 ${wreckValue(w)}</button>`; });
        if (spendableCompanion(st)) acts += `<button class="btn small ${sel.companion ? 'danger' : ''}" data-comp="1">${ic('cross')} ${card(st.companion).name} 희생 (10)</button>`;
        acts += btn('자동으로 고르기', { ui: 'autoCover' }, 'small', '', false, 'lantern') + btn('막기!', { ui: 'cover' }, 'blue big', '', tot < p.need, 'shield');
      }
      break;
    }
    case 'discard':
      t = mine ? `${W}님, ${p.why === 'flee' ? '도망치다 잃어버릴' : '부목사와 함께 두고 갈'} 카드 1장을 고르세요` : `${W}님이 카드를 버리는 중…`;
      if (mine) {
        acts = btn('이 카드 버리기', { ui: 'discard' }, 'danger', sel.cards.length ? '' : '아래에서 카드를 눌러 고르세요', !sel.cards.length, 'bin');
        if (p.why === 'flee' && spendableCompanion(st)) acts += btn(`${card(st.companion).name} 희생`, { type: 'discard', companion: true }, 'ghost', '동료를 떠나보냄', false, 'cross');
      }
      break;
    case 'pickExtra':
      t = mine ? '카드 1장을 더 버릴 사람을 고르세요' : `${W}님이 1장 더 버릴 사람을 고르는 중…`;
      if (mine) acts = p.cands.map(i => btn(`${st.seats[i].name}`, { type: 'pickExtra', target: i }, '', `${st.seats[i].hand.length}장 들고 있음`, false, 'people')).join('');
      break;
  }
  for (const i of S.mySeats()) {
    const s = st.seats[i]; if (!s.alive || !p) continue;
    if (e && s.hand.includes('C1') && ['battle', 'strike'].includes(p.type)) free += btn('지구의 박테리아 쓰기', { type: 'bacteria', seat: i }, 'green pulse', `화성인 체력 ${e.rem} → ${Math.floor(e.rem / 2)} (무료)`, false, 'microbe');
    if (curateAboard(st) && !st.settings.pledge && s.hand.includes('C10') && !['cover', 'discard', 'pickExtra', 'retrieve'].includes(p.type)) free += btn('고기 칼로 부목사 떠나보내기', { type: 'chopper', seat: i }, 'ghost', '무료', false, 'cleaver');
    for (const b of tapOptions(st, i)) { const B = CHRONICLE.find(x => x.id === b); free += btn(`업적: ${B.name}`, { type: 'tap', beat: b, seat: i }, 'primary pulse', '+2점 · 카드는 그대로', false, 'quill'); }
  }
  T.innerHTML = t; Sb.innerHTML = sub; A.innerHTML = acts; F.innerHTML = free;
}
function coverTotal() { return sel.cards.reduce((a, c) => a + coverValue(c), 0) + sel.wreck.reduce((a, w) => a + wreckValue(w), 0) + (sel.companion ? 10 : 0); }

// ───────── 손패 ─────────
function renderHand() {
  const v = viewSeat(), s = st.seats[v], p = st.pending;
  $('#handTitle').textContent = `${s.name}님의 카드`;
  $('#handInfo').textContent = `${s.hand.length} / ${limit(st)}장${s.alive ? '' : ' · 쓰러짐'} · 길게 누르면 설명`;
  const mine = p && p.seat === v && isMine(v) && !st.result, e = st.encounter;
  if (!s.hand.length) { $('#hand').innerHTML = `<div class="hand-empty">${s.alive ? '들고 있는 카드가 없습니다' : '쓰러진 여행자의 카드는 길가에 흩어졌습니다'}</div>`; return; }
  $('#hand').innerHTML = s.hand.map(c => {
    let cls = '', badge = '', bc = '';
    if (mine && p.type === 'strike') {
      if (canStrikeWith(c)) {
        cls = 'selectable';
        const opts = rankOf(c) === 13 ? Array.from({ length: 9 }, (_, k) => strikeDamage(c, k + 2)) : [strikeDamage(c)];
        if (opts.includes(e.rem)) cls += ' direct'; else if (Math.max(...opts) > e.rem) cls += ' kill';
        badge = rankOf(c) === 13 ? `피해 ${opts[0]}~${opts[8]}` : `피해 ${opts[0]}`;
      } else { cls = 'dim'; badge = '공격 불가'; }
    } else if (mine && p.type === 'cover') { cls = 'selectable'; badge = `막기 ${coverValue(c)}`; bc = 'cov'; }
    else if (mine && p.type === 'discard') cls = 'selectable';
    if (sel.cards.includes(c)) cls += ' sel';
    if (st.tapped.includes(c)) cls += ' tapped';
    return cardHTML(c, { cls, badge, badgeCls: bc, tapped: st.tapped.includes(c) });
  }).join('');
}

// ───────── 입력 ─────────
let bound = false, pressTimer = null, pressed = false, lastHover = null;
function bindStatic() {
  if (bound) return; bound = true;
  document.addEventListener('pointerdown', ev => {
    const c = ev.target.closest('.card[data-id]'); pressed = false;
    if (!c) return;
    pressTimer = setTimeout(() => { pressed = true; sfx('click'); showDetail(c.dataset.id); }, 480);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => document.addEventListener(t, () => clearTimeout(pressTimer)));
  document.addEventListener('contextmenu', ev => { if (ev.target.closest('.card')) ev.preventDefault(); });
  document.addEventListener('click', ev => {
    if (pressed) { pressed = false; ev.preventDefault(); return; }
    const b = ev.target.closest('[data-act]');
    if (b && !b.disabled) { sfx('click'); onAct(JSON.parse(b.dataset.act)); return; }
    const r = ev.target.closest('[data-rally]');
    if (r) { sel.rally = +r.dataset.rally; sfx('select'); renderPrompt(); return; }
    const w = ev.target.closest('[data-wreck]');
    if (w) { const id = w.dataset.wreck; sel.wreck = sel.wreck.includes(id) ? sel.wreck.filter(x => x !== id) : [...sel.wreck, id]; sfx('select'); renderPrompt(); return; }
    if (ev.target.closest('[data-comp]')) { sel.companion = !sel.companion; sfx('select'); renderPrompt(); return; }
    const hc = ev.target.closest('#hand .card');
    if (hc && st) { onHandCard(hc.dataset.id); return; }
    if (!st) return;
    if (ev.target.closest('#pileJourney') && myTurn() && st.pending.type === 'flip') { onAct({ type: 'flip' }); return; }
    if (ev.target.closest('#pileWayside')) { showPile('버린 카드', st.wayside, '쉼터에서 "버린 카드 되살리기"로 보급품 맨 아래에 다시 넣을 수 있어요.'); return; }
    if (ev.target.closest('#pileWreck')) { showPile('방패 (부서진 화성 기계)', st.wreckage, '화성인을 딱 맞춤으로 처치하면 얻어요. 누구든 공격을 막을 때 한 번 쓸 수 있어요.'); return; }
    if (ev.target.closest('#pileStock')) { showPile('보급품', [], `남은 보급품 ${st.stockpile.length}장. 쉼터에서 1장씩 받을 수 있어요. 다시 섞지 않습니다.`); return; }
    if (ev.target.closest('#pileJourney')) { showPile('남은 길', [], `앞으로 ${st.journey.length}장. 맨 아래는 목적지 프림로즈 힐입니다.`); return; }
    const sc = ev.target.closest('#slotLocation .card, #slotEnemy .card, #pileComp');
    if (sc) { const id = sc.dataset.id || st.companion; if (id) showDetail(id); return; }
  });
  document.addEventListener('mouseover', ev => { const c = ev.target.closest('#hand .card.selectable'); if (c && c !== lastHover) { lastHover = c; sfx('hover', { vol: .4 }); } });
}
function onHandCard(id) {
  const p = st.pending, v = viewSeat(), mine = p && p.seat === v && isMine(v);
  if (!mine) { showDetail(id); return; }
  if (p.type === 'strike') {
    if (!canStrikeWith(id)) { sfx('invalid'); toast('이 카드는 공격에 쓸 수 없어요 (박테리아는 위의 버튼으로 사용).', true); return; }
    sel.cards = sel.cards[0] === id ? [] : [id];
    if (rankOf(id) === 13) { const e = st.encounter; sel.rally = Array.from({ length: 9 }, (_, k) => k + 2).find(n => strikeDamage(id, n) === e.rem) || 10; }
    sfx('select');
  } else if (p.type === 'cover') { sel.cards = sel.cards.includes(id) ? sel.cards.filter(x => x !== id) : [...sel.cards, id]; sfx('select'); }
  else if (p.type === 'discard') { sel.cards = sel.cards[0] === id ? [] : [id]; sfx('select'); }
  else { showDetail(id); return; }
  renderHand(); renderPrompt(); fit();
}
function onAct(a) {
  const p = st && st.pending;
  if (a.ui) {
    switch (a.ui) {
      case 'result': return showResult();
      case 'recover': return pickCards('되살릴 카드를 고르세요', '고른 카드는 보급품 맨 아래로 들어가 나중에 다시 받을 수 있어요.', st.wayside, id => send(p.seat, { type: 'recover', card: id }));
      case 'retrieve': { const pc = st.encounter._pendingDmg?.card; return pickCards(`${SUITS[p.suit]} 카드 1장을 손으로`, '', st.wayside.filter(w => suitOf(w) === p.suit && w !== pc), id => send(p.seat, { type: 'retrieve', card: id })); }
      case 'regroup': return pickCards('카드 바꾸기: 가져올 카드', '고른 ♣ 카드를 버리고, 이 카드를 손으로 가져옵니다.', st.wayside, id => send(p.seat, { type: 'regroup', card: a.card, take: id }));
      case 'autoCover': { const c = bestCover(st, p.seat, p.need); if (!c) return toast('막을 방법이 없어요…', true); sel.cards = c.cards; sel.wreck = c.wreck; sel.companion = c.companion; sfx('select'); renderHand(); renderPrompt(); return; }
      case 'cover': return send(p.seat, { type: 'cover', cards: sel.cards, wreck: sel.wreck, companion: sel.companion });
      case 'discard': return send(p.seat, { type: 'discard', card: sel.cards[0] });
      case 'suggestStrike': { const b = bestStrike(st, p.seat); if (b.type === 'strike') { sel.cards = [b.card]; sel.rally = b.rally || null; } else if (b.type === 'regroup') sel.cards = [b.card]; sfx('select'); renderHand(); renderPrompt(); return; }
    }
    return;
  }
  const seat = a.seat != null ? a.seat : (p ? p.seat : viewSeat());
  const act = { ...a }; delete act.seat;
  send(seat, act);
}
function send(seat, action) { S.act(seat, action); }

// ───────── 모달 ─────────
export function modal(html) { $('#modalBody').innerHTML = html; $('#modal').classList.remove('hidden'); hydrateIcons($('#modalBody')); }
export function closeModal() { $('#modal').classList.add('hidden'); }
function pickCards(title, hint, ids, cb) {
  if (!ids.length) return toast('고를 카드가 없어요.', true);
  modal(`<h2>${ic('recycle')} ${title}</h2>${hint ? `<p class="hint">${hint}</p>` : ''}<div class="pick-grid">${ids.map(id => cardHTML(id, { noAbil: true })).join('')}</div>`);
  $('#modalBody').querySelectorAll('.pick-grid .card').forEach(el => el.addEventListener('click', () => { sfx('select'); closeModal(); cb(el.dataset.id); }));
}
function showPile(title, ids, hint) { modal(`<h2>${title}</h2><p class="hint">${hint}</p>${ids.length ? `<div class="pick-grid">${ids.map(id => cardHTML(id, { noAbil: true })).join('')}</div>` : ''}`); }
export function showDetail(id) {
  const c = card(id); let extra = '';
  if (c.suit === 'S') { const m = martianStats(st || { seats: [{ alive: true }] }, id); extra = `<p>체력 <b>${m.hp}</b> · 공격 <b>${m.atk}</b>${rankOf(id) >= 11 ? ' · 거대 기계' : ''}<br><span class="hint">체력만큼 피해를 주면 쓰러져요. 살아남으면 모든 사람을 ${m.atk}만큼 공격해요.</span></p>`; }
  else if (c.suit === 'D' || c.suit === 'C') extra = `<p>공격하면 피해 <b>${id === 'C1' ? '없음 (대신 체력 절반)' : rankOf(id) === 13 ? '숫자 골라서 ' + (c.suit === 'D' ? '4~20' : '2~10') : strikeDamage(id)}</b> · 막을 때 <b>${coverValue(id)}</b></p>`;
  else if (rankOf(id) <= 10 || rankOf(id) === 1) extra = `<p>쉼터에서 행동 <b>${rankOf(id) === 1 ? 1 : rankOf(id)}</b>번</p>`;
  else extra = `<p>쉼터 행동 <b>10</b>번 · 동료가 없으면 함께 떠납니다</p>`;
  modal(`<div class="detail">${cardHTML(id, { cls: 'big' })}<div class="txt"><h2>${rankLabel(c.rank)}${SUITS[c.suit]} ${c.name}</h2>
    <p class="hint" style="font-family:var(--en);font-style:italic">${c.en} · ${SUIT_LABEL[c.suit]}</p>${extra}
    ${c.ability ? `<p><b>능력</b> ${c.ability}</p>` : ''}<p style="font-family:var(--serif);font-style:italic">“${c.quote}”</p>
    <p class="hint" style="font-family:var(--en);font-style:italic">“${c.quoteEn}”</p></div></div>`);
}
export function showMissions() {
  if (!st) return; const v = viewSeat(), s = st.seats[v];
  if (!st.settings.missions) return modal(`<h2>${ic('target')} 비밀 목표</h2><p>이번 게임은 비밀 목표가 꺼져 있습니다.</p>`);
  modal(`<h2>${ic('target')} ${esc(s.name)}님의 비밀 목표</h2><p class="hint">이기면, 이룬 목표 중 <b>점수가 큰 2개</b>가 내 점수가 됩니다. 다른 사람에게는 보이지 않아요.</p>
   <div class="mlist">${s.missions.map(mid => { const m = missionById(mid), pts = missionDone(st, v, mid); return `<div class="mitem ${pts ? 'done' : ''}"><span class="ok">${ic(pts ? 'ok' : 'target')}</span><div><b>${m.name}</b><div class="d">${m.desc}</div></div><span class="pts">${m.bonus ? m.pts + '/' + m.bonus : m.pts}점</span></div>`; }).join('')}</div>
   <p class="hint">체크 표시는 "지금 끝난다면" 기준입니다.</p>`);
}
export function showChronicle() {
  if (!st) return;
  if (!st.settings.chronicle) return modal(`<h2>${ic('book')} 이야기 업적</h2><p>이번 게임은 업적이 꺼져 있습니다.</p>`);
  modal(`<h2>${ic('book')} 이야기 업적 — 함께 쓰는 기록</h2><p class="hint">원작의 장면을 재현하면 모두에게 <b>2점</b>씩 (이겼을 때). 조건이 맞으면 안내판에 <b>업적 버튼</b>이 나타나요. 카드는 잃지 않습니다.</p>
   <div class="mlist">${CHRONICLE.map(b => `<div class="mitem ${st.chronicle[b.id] ? 'done' : ''}"><span class="ok">${ic(st.chronicle[b.id] ? 'ok' : b.disabled ? 'next' : 'quill')}</span><div><b>${b.name}</b><div class="d">${b.desc}</div></div><span class="pts">+2</span></div>`).join('')}</div>`);
}
export function showLog() {
  if (!st) return;
  modal(`<h2>${ic('scroll')} 여정 기록</h2><div class="logmodal">${st.log.slice(-80).reverse().map(l => `<div>${esc(l)}</div>`).join('')}</div>`);
}
export function showResult() {
  const r = st.result; if (!r) return;
  let h = `<div class="endtitle ${r.win ? 'win' : 'lose'}">${r.win ? '생존 — 프림로즈 힐' : '문명의 패주'}</div><p class="endq">${esc(r.why)}</p>`;
  if (r.win) {
    const sc = r.score;
    h += `<p class="endq">${sc.ending === 'wife' ? '“화자의 결말 — 당신들은 서로를 찾았다.”' : '“당신은 침묵을 홀로 마주한다.”'}</p><div class="score-big">${sc.total}점</div><h3>${ic('book')} 이야기 업적 ${sc.chronicle}점</h3><h3>${ic('target')} 비밀 목표</h3><div class="mlist">`;
    for (const pl of sc.players) { const s = st.seats[pl.seat]; h += `<div class="mitem"><div style="flex:1"><b>${esc(s.name)}</b> ${s.alive ? '' : '(쓰러짐)'}<div class="d">${pl.missions.map(m => `${m.pts ? '○' : '×'} ${missionById(m.mid).name} ${m.pts ? '+' + m.pts : ''}`).join(' · ') || '목표 없음'}</div></div><span class="pts">${pl.total}점</span></div>`; }
    h += '</div>';
  } else h += `<p class="endq" style="margin-top:14px">“이 여정은 이기기보다 지기 쉽게 만들어졌습니다. 다시 도전하세요!”</p>`;
  h += `<div class="row" style="justify-content:center">${S.canRestart() ? `<button class="btn primary big" id="btnRestart">${ic('recycle')} 다시 하기</button>` : '<span class="hint">방장이 다시 시작할 수 있어요.</span>'}<button class="btn ghost" id="btnToLobby">${ic('door')} 처음 화면으로</button></div>`;
  modal(h);
  const rb = $('#btnRestart'); if (rb) rb.onclick = () => { closeModal(); S.restart(); };
  $('#btnToLobby').onclick = () => { closeModal(); S.toLobby(); };
}

// ───────── 연출 ─────────
function rectOf(el) { return el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0, bottom: innerHeight / 2 }; }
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
  $('#fxLayer').appendChild(im); setTimeout(() => im.remove(), 850);
}
function particles(x, y, color, n = 18) {
  for (let k = 0; k < n; k++) {
    const d = document.createElement('div'); d.className = 'particle'; const a = Math.random() * Math.PI * 2, r = 40 + Math.random() * 90;
    d.style.cssText = `left:${x}px;top:${y}px;background:${color};box-shadow:0 0 8px ${color};--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r}px`;
    $('#fxLayer').appendChild(d); setTimeout(() => d.remove(), 900);
  }
}
function dmgNum(x, y, text, cls = '') { const d = document.createElement('div'); d.className = 'dmgnum ' + cls; d.textContent = text; d.style.left = x + 'px'; d.style.top = y + 'px'; document.body.appendChild(d); setTimeout(() => d.remove(), 1150); }
function floatOn(el, text, color) { if (!el) return; const r = rectOf(el); const d = document.createElement('div'); d.className = 'float-num'; d.style.cssText = `left:${r.left + r.width / 2 - 20}px;top:${r.top}px;color:${color}`; d.textContent = text; document.body.appendChild(d); setTimeout(() => d.remove(), 1150); }
function pulseEl(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
async function fly(id, fromEl, toEl, ms = 420, back = false) {
  const a = rectOf(fromEl), b = rectOf(toEl), w = 80;
  const d = document.createElement('div'); d.className = 'flycard';
  d.innerHTML = back ? cardHTML(null, { back: 'stock' }) : cardHTML(id, { noAbil: true });
  d.firstChild.style.setProperty('--cw', w + 'px');
  d.style.left = (a.left + a.width / 2 - w / 2) + 'px'; d.style.top = (a.top + a.height / 2 - w * .7) + 'px';
  document.body.appendChild(d); await wait(16);
  d.style.transition = `transform ${ms}ms cubic-bezier(.4,.1,.3,1),opacity ${ms}ms`;
  d.style.transform = `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) rotate(${(Math.random() - .5) * 30}deg)`;
  await wait(ms); d.remove();
}
function chatBubble(seat, text) { const el = seatEl(seat); if (!el) return; const b = document.createElement('div'); b.className = 'bubble'; b.textContent = text; el.appendChild(b); setTimeout(() => b.remove(), 2700); }
function flameAt(x, y, scale = 1, dur = 1100, delay = 0) {
  const f = document.createElement('div'); f.className = 'flame';
  f.style.cssText = `left:${x - 48}px;top:${y - 170 * scale}px;transform:scale(${scale});transform-origin:50% 100%;animation-duration:.85s,.35s;animation-delay:${delay}ms,${delay + dur - 350}ms`;
  $('#fxLayer').appendChild(f); setTimeout(() => f.remove(), dur + delay + 50);
}
function burnCard(el, n = 5, dur = 1200) {
  if (!el) return; const r = rectOf(el), sc = Math.max(.35, Math.min(1.2, r.width / 150));
  for (let k = 0; k < n; k++) flameAt(r.left + r.width * (.15 + .7 * k / Math.max(1, n - 1)), r.bottom - r.height * .05, (.75 + Math.random() * .5) * sc, dur, k * 60);
}
function beam(fromEl, toEl, color = '255,140,40') {
  const a = center(fromEl), b = center(toEl), dx = b.x - a.x, dy = b.y - a.y;
  const d = document.createElement('div'); d.className = 'beam';
  d.style.cssText = `left:${a.x}px;top:${a.y}px;width:${Math.hypot(dx, dy)}px;transform:rotate(${Math.atan2(dy, dx) * 180 / Math.PI}deg);--c:${color}`;
  $('#fxLayer').appendChild(d); setTimeout(() => d.remove(), 650);
}
function dome(el, color = '#8fc0ee') { if (!el) return; const c = center(el), r = rectOf(el); fxSprite('circle_01', c.x, c.y, Math.max(r.width, r.height) * 1.25, 'dome', color, 0); }
async function hitstop(ms = 90) { document.body.classList.add('hitstop'); await wait(ms); document.body.classList.remove('hitstop'); }

async function play(e) {
  const E = enemyEl();
  switch (e.type) {
    case 'start': sfx('shuffle'); playBgm('road'); banner('여정의 시작', '', '목적지: 프림로즈 힐'); await wait(900); sfx('deal'); await wait(300); break;
    case 'flip': {
      sfx('flip');
      const el = e.kind === 'martian' ? enemyEl() : document.querySelector('#slotLocation .card');
      if (e.kind === 'martian') {
        const big = rankOf(e.card) === 1, titan = rankOf(e.card) >= 11;
        playBgm('battle'); ambience(true); pulseEl(el, 'land'); sfx('warp', { vol: .55 });
        await wait(330);
        sfx(big ? 'boombig' : 'lowboom', { vol: big ? 1 : .8 }); sfx('metal1', { vol: .6 }); shake(big || titan); vignette();
        if (el) { const c = center(el), r = rectOf(el); fxSprite('circle_01', c.x, r.bottom, r.width * 2.2, 'ring', '#ff7a3a', 0); particles(c.x, r.bottom - 10, '#d9a070', 22); }
        await wait(120); sfx(big || titan ? 'tripod' : 'alien', { vol: .75 });
        if (big) { sfx('alarm', { vol: .5, delay: 300 }); burnCard(el, 6, 1600); banner('전투 기계!', '', '숨을 수 없다 — 싸우거나 도망쳐라'); }
        else banner(card(e.card).name, '', `${titan ? '거대 기계 · ' : ''}체력 ${e.hp} · 공격 ${e.atk}`);
        await wait(big ? 1300 : 900);
      } else {
        pulseEl(el, 'flipin'); playBgm('road'); ambience(false); await wait(150); sfx('turn', { vol: .7 });
        banner(card(e.card).name, 'gold', e.card === 'H1' ? '최종 목적지!' : '잠시 쉬어갈 곳'); await wait(800);
      }
      break;
    }
    case 'forage': sfx('draw'); await fly(e.card, $('#pileStock'), srcEl(e.seat), 380, !isMine(e.seat)); break;
    case 'recover': sfx('slide'); await fly(e.card, $('#pileWayside'), $('#pileStock'), 380); break;
    case 'pass': sfx('pluck', { vol: .5 }); await wait(150); break;
    case 'fight': sfx('clash', { vol: .8 }); banner('싸운다!'); await wait(600); break;
    case 'hideOk': sfx('static', { vol: .3 }); sfx('step1'); await wait(160); sfx('step2'); if (E) E.classList.add('hidden-fog'); vignette('blue'); banner('들키지 않았다', 'blue', `다시 숨으려면 ${e.threshold}보다 작아야 해요`); await fly(e.card, $('#pileStock'), srcEl(e.seat), 420); await wait(450); if (E) E.classList.remove('hidden-fog'); break;
    case 'hideFail': sfx('alien', { vol: .7 }); await wait(250); sfx('zap'); if (E) beam(E, seatEl(st.lead)); sfx('punch2', { delay: 120 }); shake(); vignette(); banner('들켰다 — 기습!', '', '공격 차례인 사람이 바로 공격받아요'); await wait(900); break;
    case 'strike': {
      const d = suitOf(e.card) === 'D', thunder = e.card === 'D1';
      sfx('slide', { vol: .6 });
      await fly(e.card, srcEl(e.seat), E || $('#slotEnemy'), 360);
      const c = center(E), st0 = st.encounter || ghost;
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
      if (rankOf(e.card) === 12) { await wait(200); sfx('forcefield'); sfx('heal', { vol: .6 }); vignette('blue'); alive(st).forEach(s => dome(seatEl(s.i))); banner('보호막', 'blue', '이번 화성인 공격 −5'); }
      if (thunder) { await wait(200); alive(st).forEach(s => dome(seatEl(s.i), '#ffd77a')); banner('썬더 차일드!', 'gold', '20 피해 · 화성인 공격 −10'); }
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
      burnCard(E, 6, 1300); await wait(250); pulseEl(E, 'dying');
      if (e.direct) { await wait(250); sfx('bell'); sfx('reveal', { delay: 120 }); vignette('gold'); banner('딱 맞춤!', 'gold', `${card(e.card).name} 처치 · 방패 ${wreckValue(e.card)} 획득`); }
      else banner('처치!', '', card(e.card).name);
      await wait(1100); playBgm('road'); ambience(false);
      break;
    }
    case 'noCounter': await wait(200); break;
    case 'counter': {
      pulseEl(E, 'lunge'); sfx(e.amt >= 12 ? 'heatray2' : 'heatray', { vol: .85 }); await wait(160);
      for (const s of alive(st)) beam(E, seatEl(s.i));
      await wait(140); sfx('flame', { vol: .45 }); sfx('lowboom2', { vol: .6 }); shake(e.amt >= 12); vignette();
      banner(`열선 공격 ${e.amt}!`, '', '모두 각자 막아야 해요');
      for (const s of alive(st)) { const el = seatEl(s.i), c = center(el), r = rectOf(el); fxSprite('spark_03', c.x, c.y, 140, 'spark', '#ff3a1a'); flameAt(c.x, r.bottom, .55, 900); pulseEl(el, 'hurt'); }
      await wait(800); break;
    }
    case 'cover': sfx(e.wreck && e.wreck.length ? 'plate' : 'shield', { vol: .9 }); sfx('forcefield', { vol: .45 }); dome(seatEl(e.seat)); pulseEl(seatEl(e.seat), 'shielded'); floatOn(seatEl(e.seat), '막음 ' + e.need, '#9fd0ff'); await wait(420); break;
    case 'fall': sfx('grunt'); sfx('flame', { vol: .6 }); sfx('gameover', { delay: 250, vol: .7 }); burnCard(seatEl(e.seat), 4, 1400); pulseEl(seatEl(e.seat), 'hurt'); vignette(); shake(true); banner(`${st.seats[e.seat].name} 쓰러짐`, '', '카드가 길가에 흩어졌다'); await wait(1300); break;
    case 'round': { const f = st.seats[e.front]; if (f) toast(`${e.round}라운드 — 공격 차례: ${f.name}`); await wait(250); break; }
    case 'fleeStart': sfx('run'); banner('도망쳐라!', 'blue', '모두 카드 1장씩 버립니다'); await wait(700); break;
    case 'discard': sfx('place'); if (e.card) await fly(e.card, srcEl(e.seat), $('#pileWayside'), 300); break;
    case 'fled': sfx('run'); sfx('step2', { delay: 150 }); pulseEl(E, 'fleeaway'); banner('탈출!', 'blue', '화성인은 앞으로 갈 길 어딘가에 숨었다'); await wait(950); playBgm('road'); ambience(false); break;
    case 'sacrificeStart': sfx('question'); await wait(300); break;
    case 'curateTaken': sfx('burn'); sfx('grunt', { delay: 200, rate: 1.2 }); banner('부목사가 끌려갔다', '', '“우리가 무슨 죄를 지었단 말입니까?”'); pulseEl(E, 'fleeaway'); await wait(1200); playBgm('road'); ambience(false); break;
    case 'companionJoin': sfx('relic'); sfx('powerup', { delay: 200, vol: .6 }); vignette('gold'); banner(`${card(e.card).name} 합류`, 'gold', card(e.card).ability); await wait(1300); break;
    case 'companionLeave': sfx('burn'); banner(`${card(e.card).name}이(가) 떠났다`); await wait(900); break;
    case 'bacteria': { const c = center(E); sfx('slime'); sfx('potion', { delay: 100 }); sfx('magic', { delay: 250 }); pulseEl(E, 'sick'); vignette('green'); particles(c.x, c.y, '#7dff6a', 34); banner('지구의 박테리아!', 'green', `체력 ${e.before} → ${e.after}`); uiHP = e.after; updateHP(); await wait(1100); break; }
    case 'chopper': sfx('sword1'); sfx('burn', { delay: 200 }); banner('칼날을 돌렸다', '', '부목사가 떠났습니다'); await wait(1100); break;
    case 'chronicle': { const b = CHRONICLE.find(x => x.id === e.beat); sfx('shine'); sfx('achieve', { delay: 100, vol: .7 }); toast(`이야기 업적 「${b.name}」 +2점`); await wait(500); break; }
    case 'tap': sfx('shine'); await wait(200); break;
    case 'turn': if (isMine(e.lead) && st.pending && st.pending.type === 'flip') sfx('turn', { vol: .8 }); await wait(150); break;
    case 'chat': chatBubble(e.seat, e.text); sfx('pluck', { vol: .6 }); break;
    case 'gameOver':
      ambience(false);
      if (e.win) { sfx('win2'); sfx('victory', { delay: 300, vol: .7 }); vignette('gold'); banner('프림로즈 힐', 'gold', '화성인의 몰락을 지켜보았다'); }
      else { sfx('lose2'); sfx('lose', { delay: 300, vol: .6 }); vignette(); banner('여정의 끝', '', '모든 여행자가 쓰러졌다'); }
      playBgm('menu'); await wait(1800); showResult(); break;
  }
}

export function toast(msg, isErr) { const d = document.createElement('div'); d.className = 'toast' + (isErr ? ' err' : ''); d.textContent = msg; $('#toasts').appendChild(d); setTimeout(() => d.remove(), 2700); if (isErr) sfx('error', { vol: .6 }); }
export function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
