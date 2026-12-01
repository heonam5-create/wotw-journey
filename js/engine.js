// 우주전쟁: 여정 — 룰 엔진 (룰북 v0.5 §3~§14)
// 모든 행동은 apply(state, seat, action) 으로만 바뀝니다. 호스트가 권한을 가집니다.
import { CARDS, card, suitOf, rankOf, coverValue, rankLabel, SUITS, CHRONICLE, MISSIONS, missionById } from './data.js';

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const cname = id => `${rankLabel(rankOf(id))}${SUITS[suitOf(id)]} ${card(id).name}`;

// ───────── 셋업 (§3) ─────────
export function createGame(seatDefs, settings = {}) {
  const st = {
    v: 1,
    settings: { limitMod: 0, missions: true, chronicle: true, pledge: false, ...settings },
    seats: seatDefs.map((s, i) => ({ i, name: s.name, kind: s.kind, owner: s.owner ?? null, hand: [], alive: true, missions: [] })),
    journey: [], stockpile: [], wayside: [], wreckage: [], removed: [], visited: [],
    location: null, encounter: null, companion: null,
    lead: 0, turn: 1, pending: null, result: null,
    tapped: [], chronicle: {}, flags: { wreckEver: false, curateFate: null, curateAt: null, killedAtPrimrose: false, fmAtPrimrose: false },
    seq: 0, events: [], log: [],
  };
  const spades = [], hearts = [];
  for (let r = 1; r <= 13; r++) { spades.push('S' + r); if (r > 1) hearts.push('H' + r); }
  st.journey = shuffle([...spades, ...hearts]);
  st.journey.push('H1'); // 프림로즈 힐은 맨 아래
  const stock = [];
  for (let r = 1; r <= 13; r++) { stock.push('D' + r); if (r > 1) stock.push('C' + r); }
  shuffle(stock);
  const half = Math.floor(stock.length / 2);
  const top = shuffle([...stock.slice(0, half), 'C1']);
  st.stockpile = [...top, ...stock.slice(half)];
  const n = st.seats.length;
  const start = n === 1 ? 4 : 3;
  for (const s of st.seats) for (let k = 0; k < start; k++) s.hand.push(st.stockpile.shift());
  // 미션 배분 (§14)
  if (st.settings.missions) {
    let pool = MISSIONS.filter(m => !(m.coop && n === 1) && !(st.settings.pledge && m.group === 'curate'));
    pool = shuffle([...pool]);
    for (const s of st.seats) {
      const got = []; const groups = new Set();
      for (let k = 0; k < pool.length && got.length < 3; k++) {
        const m = pool[k];
        if (m.group && groups.has(m.group)) continue;
        got.push(m.id); if (m.group) groups.add(m.group); pool.splice(k, 1); k--;
      }
      s.missions = got;
    }
  }
  st.lead = 0;
  log(st, `여정이 시작됩니다. 여행자 ${n}명, 가방 한도 ${limit(st)}장.`);
  if (st.settings.pledge) log(st, '⚑ 서약: 부목사를 만나면 끝까지 데려가야 합니다.');
  ev(st, 'start');
  st.pending = { type: 'flip', seat: st.lead };
  return st;
}

// ───────── 헬퍼 ─────────
function ev(st, type, data = {}) { st.seq++; st.events.push({ seq: st.seq, type, ...data }); if (st.events.length > 60) st.events.shift(); }
function log(st, msg) { st.log.push(msg); if (st.log.length > 120) st.log.shift(); }
export const alive = st => st.seats.filter(s => s.alive);
export const aliveCount = st => alive(st).length;
export function nextAlive(st, i) { const n = st.seats.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (st.seats[j].alive) return j; } return -1; }
export function limit(st) {
  let l = (st.seats.length === 1 ? 7 : 5) + (st.settings.limitMod || 0);
  if (st.companion === 'H12') l += 1;
  if (st.companion === 'H11') l -= 1;
  return l;
}
export const curateAboard = st => st.companion === 'H11';
const nm = (st, i) => st.seats[i].name;
function toWayside(st, id) {
  st.wayside.push(id);
  if (id === 'C2' && st.location === 'H3') beat(st, 'deputation');
}
function beat(st, id) {
  if (!st.settings.chronicle || st.chronicle[id]) return;
  st.chronicle[id] = true;
  const b = CHRONICLE.find(c => c.id === id);
  log(st, `📜 연대기 달성: 「${b.name}」 (+2)`);
  ev(st, 'chronicle', { beat: id });
}
export function martianStats(st, id) {
  const r = rankOf(id);
  if (r === 1) return { hp: 40 + 10 * Math.max(0, aliveCount(st) - 1), atk: 20 };
  return { hp: 2 * r, atk: r };
}
// 숨기 가능 여부
export function canHide(st) {
  const e = st.encounter; if (!e || !e.hideAvailable) return false;
  if (rankOf(e.card) === 1 || curateAboard(st)) return false;
  const lead = st.seats[st.lead];
  if (lead.hand.length >= limit(st)) return false;
  if (!st.stockpile.length) return false;
  return st.stockpile.some(c => rankOf(c) < e.threshold);
}
export function hideChance(st) {
  const e = st.encounter; if (!e || !st.stockpile.length) return 0;
  return st.stockpile.filter(c => rankOf(c) < e.threshold).length / st.stockpile.length;
}
export function canFlee(st) {
  if (!st.encounter || curateAboard(st) || !st.journey.length) return false;
  return alive(st).some(s => s.hand.length > 0) || spendableCompanion(st);
}
export function canSacrifice(st) {
  if (!st.encounter || !curateAboard(st) || st.settings.pledge) return false;
  if (rankOf(st.encounter.card) === 1 || !st.journey.length) return false;
  return alive(st).some(s => s.hand.length > 0);
}
export const spendableCompanion = st => st.companion === 'H12' || st.companion === 'H13';
// 타격 피해 계산
export function strikeDamage(id, rally) {
  const s = suitOf(id), r = rankOf(id);
  if (s === 'D' && r === 1) return 20;
  if (r === 1) return 0;
  let v = r >= 11 ? 10 : r;
  if (r === 13 && rally) v = Math.max(2, Math.min(10, rally));
  return s === 'D' ? v * 2 : v;
}
export const canStrikeWith = id => !(suitOf(id) === 'C' && rankOf(id) === 1);
export function availableCover(st, seat) {
  const s = st.seats[seat];
  return s.hand.reduce((a, c) => a + coverValue(c), 0) +
    st.wreckage.reduce((a, w) => a + wreckValue(w), 0) + (spendableCompanion(st) ? 10 : 0);
}
export const wreckValue = id => rankOf(id) === 1 ? 20 : rankOf(id);

// ───────── 행동 목록(검증용) ─────────
export function isFreeAction(a) { return ['bacteria', 'chopper', 'tap', 'chat'].includes(a.type); }

export function apply(st, seat, a) {
  if (st.result && a.type !== 'chat') return err('게임이 끝났습니다.');
  if (a.type === 'chat') { ev(st, 'chat', { seat, text: String(a.text).slice(0, 40) }); return ok(); }
  if (isFreeAction(a)) return free(st, seat, a);
  const p = st.pending;
  if (!p) return err('대기 중인 결정이 없습니다.');
  if (p.seat !== seat) return err('지금은 당신의 차례가 아닙니다.');
  const h = HANDLERS[p.type];
  if (!h) return err('알 수 없는 단계');
  const r = h(st, seat, a, p);
  return r || ok();
}
const ok = () => ({ ok: true });
const err = (msg) => ({ ok: false, msg });

const HANDLERS = {
  flip(st, seat, a) {
    if (a.type !== 'flip') return err('카드를 뒤집으세요.');
    const id = st.journey.shift();
    if (suitOf(id) === 'H') {
      if (st.location) st.visited.push(st.location);
      st.location = id;
      const r = rankOf(id);
      const acts = r >= 11 ? 10 : r;
      log(st, `♥ ${nm(st, seat)}이(가) ${cname(id)}에 도착했습니다. 휴식 행동 ${acts}회.`);
      ev(st, 'flip', { card: id, kind: 'location' });
      if (id === 'H9' && st.companion === 'H12') beat(st, 'leatherhead');
      st.pending = { type: 'refuge', seat: st.lead, left: acts, total: acts, passes: 0 };
    } else {
      const { hp, atk } = martianStats(st, id);
      st.encounter = { card: id, hp, rem: hp, atk, round: 1, front: st.lead, threshold: rankOf(id), hideAvailable: true, noCounter: false, shelter: 0, hides: 0 };
      log(st, `♠ ${cname(id)} 출현! 체력 ${hp} / 공격 ${atk}`);
      ev(st, 'flip', { card: id, kind: 'martian', hp, atk });
      st.pending = { type: 'battle', seat: st.lead };
    }
  },

  refuge(st, seat, a, p) {
    const s = st.seats[seat];
    if (a.type === 'forage') {
      if (s.hand.length >= limit(st)) return err('가방이 가득 찼습니다.');
      if (!st.stockpile.length) return err('비축 더미가 비었습니다.');
      const c = st.stockpile.shift(); s.hand.push(c);
      log(st, `🎒 ${s.name}: 보급 (1장 획득)`);
      ev(st, 'forage', { seat, card: c });
    } else if (a.type === 'recover') {
      const k = st.wayside.indexOf(a.card);
      if (k < 0) return err('길가에 그 카드가 없습니다.');
      st.wayside.splice(k, 1); st.stockpile.push(a.card);
      log(st, `♻ ${s.name}: ${cname(a.card)}을(를) 비축 더미 아래로 회수`);
      ev(st, 'recover', { seat, card: a.card });
    } else if (a.type === 'pass') {
      p.passes++;
      ev(st, 'pass', { seat });
      if (p.passes >= aliveCount(st)) return endRefuge(st);
      p.seat = nextAlive(st, seat); return;
    } else if (a.type === 'endRefuge') {
      log(st, `${s.name}: 휴식을 마칩니다.`);
      return endRefuge(st);
    } else return err('휴식 행동을 고르세요.');
    p.left--; p.passes = 0;
    if (p.left <= 0) return endRefuge(st);
    p.seat = nextAlive(st, seat);
  },

  battle(st, seat, a, p) {
    const e = st.encounter;
    if (a.type === 'fight') {
      e.hideAvailable = false;
      ev(st, 'fight', { seat });
      st.pending = { type: 'strike', seat: e.front };
      if (!st.seats[e.front].hand.some(canStrikeWith)) { log(st, `${nm(st, e.front)}: 타격할 카드가 없습니다.`); }
      return;
    }
    if (a.type === 'hide') {
      if (!canHide(st)) return err('지금은 숨을 수 없습니다.');
      const c = st.stockpile.shift();
      e.hides++;
      if (rankOf(c) < e.threshold) {
        st.seats[st.lead].hand.push(c);
        e.threshold = rankOf(c);
        e.noCounter = true;
        if (rankOf(c) === 1) e.hideAvailable = false;
        log(st, `👁 숨기 성공! 공개 ${cname(c)} → ${nm(st, st.lead)}의 가방으로. 이번 라운드 반격 없음.`);
        ev(st, 'hideOk', { seat: st.lead, card: c, threshold: e.threshold });
      } else {
        toWayside(st, c);
        e.hideAvailable = false; e.noCounter = false;
        log(st, `💥 들켰다! 공개 ${cname(c)} (기준 ${e.threshold} 미만 실패) → 매복 공격!`);
        ev(st, 'hideFail', { card: c });
        startCover(st, [e.front], e.atk, 'ambush');
      }
      return;
    }
    if (a.type === 'flee') {
      if (!canFlee(st)) return err('지금은 도망칠 수 없습니다.');
      log(st, `🏃 ${nm(st, seat)}의 명령: 도망친다! 각자 1장씩 버립니다.`);
      ev(st, 'fleeStart');
      const q = alive(st).map(s => s.i);
      const order = rotate(q, st.lead).filter(i => st.seats[i].hand.length || spendableCompanion(st));
      st.pending = { type: 'discard', seat: order[0], queue: order.slice(1), why: 'flee' };
      return;
    }
    if (a.type === 'sacrifice') {
      if (!canSacrifice(st)) return err('지금은 부목사를 내줄 수 없습니다.');
      log(st, `✝ 화성인이 부목사를 데려가게 합니다. 모두 1장씩, 그리고 한 명이 1장 더.`);
      ev(st, 'sacrificeStart');
      const order = rotate(alive(st).map(s => s.i), st.lead).filter(i => st.seats[i].hand.length);
      st.pending = { type: 'discard', seat: order[0], queue: order.slice(1), why: 'sacrifice' };
      return;
    }
    return err('싸움 / 숨기 / 도망 중에서 고르세요.');
  },

  strike(st, seat, a, p) {
    const e = st.encounter, s = st.seats[seat];
    if (a.type === 'pass') {
      if (s.hand.some(canStrikeWith)) return err('타격할 카드가 있으면 1장 내야 합니다.');
      log(st, `${s.name}: 타격하지 못했습니다.`);
      ev(st, 'noStrike', { seat });
      return afterStrike(st, 0, null);
    }
    if (a.type === 'regroup') {
      const k = s.hand.indexOf(a.card);
      if (k < 0 || suitOf(a.card) !== 'C' || rankOf(a.card) === 1) return err('재집결은 ♣ 카드로만 가능합니다.');
      const t = st.wayside.indexOf(a.take);
      if (t < 0) return err('길가에서 가져올 카드를 고르세요.');
      s.hand.splice(k, 1);
      const took = st.wayside.splice(t, 1)[0];
      toWayside(st, a.card);
      s.hand.push(took);
      log(st, `↺ ${s.name}: ${cname(a.card)}로 재집결 → ${cname(took)} 획득 (피해 없음)`);
      ev(st, 'regroup', { seat, card: a.card, took });
      return afterStrike(st, 0, null);
    }
    if (a.type !== 'strike') return err('타격할 카드를 고르세요.');
    const k = s.hand.indexOf(a.card);
    if (k < 0) return err('가방에 없는 카드입니다.');
    if (!canStrikeWith(a.card)) return err('그 카드로는 타격할 수 없습니다.');
    const id = a.card, r = rankOf(id), su = suitOf(id);
    const dmg = strikeDamage(id, a.rally);
    s.hand.splice(k, 1);
    if (su === 'D' && r === 1) { e.shelter += 10; st.removed.push(id); }
    else toWayside(st, id);
    if (r === 12) e.shelter += 5;
    const rallyTxt = r === 13 && a.rally ? ` (${a.rally}(으)로 집결)` : '';
    log(st, `⚔ ${s.name}: ${cname(id)}${rallyTxt} → ${dmg} 피해`);
    ev(st, 'strike', { seat, card: id, dmg, rally: a.rally || null });
    // 잭의 회수 (§9)
    if (r === 11) {
      const opts = st.wayside.filter(w => suitOf(w) === su && w !== id);
      if (opts.length && s.hand.length < limit(st)) {
        e._pendingDmg = { dmg, card: id };
        st.pending = { type: 'retrieve', seat, suit: su };
        return;
      } else log(st, `(${card(id).name}: 회수할 카드가 없습니다.)`);
    }
    return afterStrike(st, dmg, id);
  },

  retrieve(st, seat, a) {
    const e = st.encounter, s = st.seats[seat];
    const pd = e._pendingDmg; delete e._pendingDmg;
    if (a.type === 'retrieve') {
      const t = st.wayside.indexOf(a.card);
      if (t < 0 || suitOf(a.card) !== pd.card[0] || a.card === pd.card) return err('같은 무늬의 다른 카드를 고르세요.');
      st.wayside.splice(t, 1); s.hand.push(a.card);
      log(st, `✋ ${card(pd.card).name}의 회수: ${cname(a.card)}을(를) 가방으로`);
      ev(st, 'retrieve', { seat, card: a.card });
    }
    return afterStrike(st, pd.dmg, pd.card);
  },

  cover(st, seat, a, p) {
    const s = st.seats[seat];
    if (a.type !== 'cover') return err('방어할 카드를 고르세요.');
    const cards = a.cards || [], wreck = a.wreck || [];
    let total = 0;
    const hand = [...s.hand];
    for (const c of cards) { const k = hand.indexOf(c); if (k < 0) return err('가방에 없는 카드'); hand.splice(k, 1); total += coverValue(c); }
    const wr = [...st.wreckage];
    for (const w of wreck) { const k = wr.indexOf(w); if (k < 0) return err('잔해 없음'); wr.splice(k, 1); total += wreckValue(w); }
    if (a.companion) { if (!spendableCompanion(st)) return err('동행을 소모할 수 없습니다.'); total += 10; }
    if (total < p.need) return err(`방어가 부족합니다 (${total}/${p.need}).`);
    s.hand = hand; st.wreckage = wr;
    for (const w of wreck) st.removed.push(w);
    for (const c of cards) toWayside(st, c);
    if (a.companion) spendCompanion(st, seat);
    log(st, `🛡 ${s.name}: ${p.need} 방어 (${total} 사용${wreck.length ? ', 잔해 포함' : ''})`);
    ev(st, 'cover', { seat, need: p.need, total, cards, wreck, companion: !!a.companion });
    return nextCover(st);
  },

  discard(st, seat, a, p) {
    const s = st.seats[seat];
    if (a.type !== 'discard') return err('버릴 카드를 고르세요.');
    if (a.companion) { if (!spendableCompanion(st) || p.why === 'sacrifice') return err('동행을 소모할 수 없습니다.'); spendCompanion(st, seat); }
    else {
      const k = s.hand.indexOf(a.card); if (k < 0) return err('가방에 없는 카드');
      s.hand.splice(k, 1); toWayside(st, a.card);
    }
    log(st, `${s.name}: ${a.companion ? '동행을 희생' : cname(a.card) + ' 버림'}`);
    ev(st, 'discard', { seat, card: a.card || null });
    const nextQ = p.queue.filter(i => st.seats[i].hand.length || (p.why === 'flee' && spendableCompanion(st)));
    if (nextQ.length) { st.pending = { ...p, seat: nextQ[0], queue: nextQ.slice(1) }; return; }
    if (p.why === 'sacrifice' && !p.extra) {
      const cands = alive(st).filter(x => x.hand.length).map(x => x.i);
      if (cands.length) { st.pending = { type: 'pickExtra', seat: st.lead, cands }; return; }
    }
    return finishEscape(st, p.why);
  },

  pickExtra(st, seat, a, p) {
    if (a.type !== 'pickExtra' || !p.cands.includes(a.target)) return err('1장 더 버릴 사람을 고르세요.');
    st.pending = { type: 'discard', seat: a.target, queue: [], why: 'sacrifice', extra: true };
  },
};

function rotate(list, start) { const k = list.indexOf(start); if (k < 0) return list; return [...list.slice(k), ...list.slice(0, k)]; }

function spendCompanion(st, seat) {
  const c = st.companion; st.companion = null;
  log(st, `💔 ${nm(st, seat)}이(가) 동행 ${card(c).name}을(를) 떠나보냈습니다 (10으로 사용).`);
  ev(st, 'companionLeave', { card: c, seat });
}

function endRefuge(st) {
  const id = st.location;
  if (rankOf(id) >= 11 && !st.companion && id !== 'H1') {
    st.companion = id;
    log(st, `🤝 ${card(id).name}이(가) 일행에 합류했습니다! ${card(id).ability}`);
    ev(st, 'companionJoin', { card: id });
  }
  return endTurn(st);
}

function afterStrike(st, dmg, id) {
  const e = st.encounter;
  if (dmg > 0 && dmg >= e.rem) {
    const direct = dmg === e.rem;
    e.rem = 0;
    return defeat(st, direct, id);
  }
  e.rem -= dmg;
  ev(st, 'hp', { rem: e.rem });
  if (e.noCounter) {
    log(st, '숨어 있어 반격이 없습니다.');
    ev(st, 'noCounter');
    return nextRound(st);
  }
  const amt = Math.max(0, e.atk - e.shelter);
  if (e.shelter) log(st, `🕊 피난처 효과: 반격 ${e.atk} → ${amt}`);
  if (amt <= 0) { ev(st, 'noCounter'); return nextRound(st); }
  const order = rotate(alive(st).map(s => s.i), e.front);
  log(st, `🔥 ${card(e.card).name}의 반격! 모두 각자 ${amt} 방어`);
  ev(st, 'counter', { amt });
  startCover(st, order, amt, 'counter');
}

function defeat(st, direct, id) {
  const e = st.encounter;
  if (direct) { st.wreckage.push(e.card); st.flags.wreckEver = true; }
  else st.removed.push(e.card);
  log(st, direct ? `💥 직격! ${card(e.card).name} 격파 → 잔해(방패 ${wreckValue(e.card)}) 획득` : `☠ ${card(e.card).name} 격파!`);
  ev(st, 'defeat', { card: e.card, direct });
  if (e.card === 'S8' && st.location === 'H3') beat(st, 'firstBlow');
  if (id && ['D5', 'D6', 'D7', 'D11'].includes(id) && st.location === 'H7') beat(st, 'gunners');
  if (st.location === 'H1') { st.flags.killedAtPrimrose = true; if (e.card === 'S1') st.flags.fmAtPrimrose = true; }
  st.encounter = null;
  return endTurn(st);
}

function startCover(st, order, amt, why) {
  st.pending = { type: 'cover', seat: -1, queue: order, need: amt, why };
  return nextCover(st);
}
function nextCover(st) {
  const p = st.pending;
  while (p.queue.length) {
    const i = p.queue.shift();
    const s = st.seats[i];
    if (!s.alive) continue;
    if (availableCover(st, i) < p.need) { fall(st, i); continue; }
    p.seat = i; return;
  }
  // 모두 처리됨
  if (!aliveCount(st)) return lose(st, '모든 여행자가 쓰러졌습니다.');
  const e = st.encounter;
  if (!st.seats[st.lead].alive) st.lead = nextAlive(st, st.lead);
  if (p.why === 'ambush') {
    if (!st.seats[e.front].alive) e.front = nextAlive(st, e.front);
    e.shelter = 0;
    st.pending = { type: 'battle', seat: st.lead };
    return;
  }
  return nextRound(st);
}
function fall(st, i) {
  const s = st.seats[i];
  s.alive = false;
  for (const c of s.hand) toWayside(st, c);
  s.hand = [];
  log(st, `✖ ${s.name}이(가) 쓰러졌습니다…`);
  ev(st, 'fall', { seat: i });
}
function nextRound(st) {
  const e = st.encounter;
  e.round++; e.shelter = 0; e.noCounter = false; e.hideAvailable = false;
  if (!st.seats[st.lead].alive) st.lead = nextAlive(st, st.lead);
  e.front = nextAlive(st, e.front);
  ev(st, 'round', { round: e.round, front: e.front });
  st.pending = { type: 'battle', seat: st.lead };
}
function finishEscape(st, why) {
  const e = st.encounter;
  if (why === 'sacrifice') {
    st.companion = null;
    st.flags.curateFate = 'taken'; st.flags.curateAt = st.location;
    log(st, `✝ ${card(e.card).name}이(가) 부목사를 데려갔습니다. 화성인은 여정 덱으로 돌아갑니다.`);
    ev(st, 'curateTaken');
  } else {
    log(st, `🏃 탈출 성공! ${card(e.card).name}은(는) 여정 덱 속으로 돌아갔습니다. 다시 만나게 될 것입니다.`);
    ev(st, 'fled', { card: e.card });
  }
  const pos = Math.floor(Math.random() * (st.journey.length + 1));
  st.journey.splice(pos, 0, e.card);
  st.encounter = null;
  return endTurn(st);
}
function endTurn(st) {
  if (!st.journey.length) return win(st);
  st.lead = nextAlive(st, st.lead);
  st.turn++;
  st.pending = { type: 'flip', seat: st.lead };
  ev(st, 'turn', { lead: st.lead });
}
function lose(st, why) {
  st.pending = null;
  st.result = { win: false, why, score: null };
  log(st, `☠ 패배: ${why}`);
  ev(st, 'gameOver', { win: false });
}
function win(st) {
  st.pending = null;
  const score = scoreGame(st);
  st.result = { win: true, why: '프림로즈 힐에 도착해 화성인의 몰락을 지켜보았습니다.', score };
  log(st, `🌅 승리! ${st.result.why}`);
  ev(st, 'gameOver', { win: true });
}

// ───────── 무료 행동 ─────────
function free(st, seat, a) {
  const s = st.seats[seat];
  if (!s || !s.alive) return err('쓰러진 여행자는 행동할 수 없습니다.');
  const p = st.pending;
  if (a.type === 'bacteria') {
    if (!st.encounter || !p || !['battle', 'strike'].includes(p.type)) return err('전투 중에만 사용할 수 있습니다.');
    const k = s.hand.indexOf('C1'); if (k < 0) return err('박테리아가 없습니다.');
    s.hand.splice(k, 1); st.removed.push('C1');
    const before = st.encounter.rem;
    st.encounter.rem = Math.floor(before / 2);
    log(st, `🦠 ${s.name}: 지구의 박테리아! ${card(st.encounter.card).name} 체력 ${before} → ${st.encounter.rem}`);
    ev(st, 'bacteria', { seat, before, after: st.encounter.rem });
    if (st.encounter.rem <= 0) { return defeat(st, false, null) || ok(); }
    return ok();
  }
  if (a.type === 'chopper') {
    if (!curateAboard(st) || st.settings.pledge) return err('처리할 부목사가 없습니다.');
    if (p && ['cover', 'discard', 'pickExtra', 'retrieve'].includes(p.type)) return err('지금은 할 수 없습니다.');
    const k = s.hand.indexOf('C10'); if (k < 0) return err('고기 칼이 없습니다.');
    s.hand.splice(k, 1); toWayside(st, 'C10');
    st.companion = null;
    st.flags.curateFate = 'dispatched'; st.flags.curateAt = st.location;
    log(st, `🔪 ${s.name}: "마지막 한 줌의 인간다움으로, 칼날을 돌렸다." 부목사가 떠났습니다.`);
    ev(st, 'chopper', { seat });
    return ok();
  }
  if (a.type === 'tap') {
    const res = canTap(st, seat, a.beat);
    if (!res.ok) return err(res.msg);
    for (const c of res.cards) st.tapped.push(c);
    if (res.refuge) { p.left--; }
    beat(st, a.beat);
    ev(st, 'tap', { seat, cards: res.cards });
    if (res.refuge && p.left <= 0) endRefuge(st);
    return ok();
  }
  return err('알 수 없는 행동');
}
export function canTap(st, seat, beatId) {
  if (!st.settings.chronicle) return { ok: false, msg: '연대기 꺼짐' };
  const b = CHRONICLE.find(c => c.id === beatId);
  if (!b || b.disabled || st.chronicle[beatId]) return { ok: false, msg: '불가' };
  const p = st.pending;
  if (st.encounter || !p || !['flip', 'refuge'].includes(p.type)) return { ok: false, msg: '조우 밖에서만 탭할 수 있습니다.' };
  const s = st.seats[seat];
  const has = c => s.hand.includes(c) && !st.tapped.includes(c);
  if (b.companionTap) {
    if (st.companion !== b.companionTap || st.location !== b.at || st.tapped.includes(b.companionTap)) return { ok: false, msg: '조건 미충족' };
    return { ok: true, cards: [b.companionTap] };
  }
  if (!b.tap) return { ok: false, msg: '탭 불가' };
  const cards = [];
  for (const need of b.tap) {
    if (Array.isArray(need)) { const f = need.find(has); if (!f) return { ok: false, msg: '조건 미충족' }; cards.push(f); }
    else { if (!has(need)) return { ok: false, msg: '조건 미충족' }; cards.push(need); }
  }
  if (b.refuge) { if (p.type !== 'refuge' || p.seat !== seat || p.left < 1) return { ok: false, msg: '자기 휴식 차례에만' }; return { ok: true, cards, refuge: true }; }
  return { ok: true, cards };
}
export function tapOptions(st, seat) { return CHRONICLE.filter(b => canTap(st, seat, b.id).ok).map(b => b.id); }

// ───────── 점수 (§14) ─────────
export function missionDone(st, seat, mid) {
  const m = missionById(mid), s = st.seats[seat];
  const holds = c => s.alive && s.hand.includes(c);
  const f = st.flags;
  switch (mid) {
    case 'keepWife': return st.companion === 'H12' ? m.pts : 0;
    case 'keepNarrator': return st.companion === 'H13' ? m.pts : 0;
    case 'keepCurate': return st.companion === 'H11' ? m.pts : 0;
    case 'dispatchCurate': return f.curateFate === 'dispatched' ? (f.curateAt === 'H10' ? m.bonus : m.pts) : 0;
    case 'takeCurate': return f.curateFate === 'taken' ? (f.curateAt === 'H10' ? m.bonus : m.pts) : 0;
    case 'lastStand': return f.killedAtPrimrose ? m.pts : 0;
    case 'machinesFall': return f.fmAtPrimrose ? m.pts : 0;
    case 'travelLight': return s.alive && s.hand.length === 0 ? m.pts : 0;
    case 'arriveLaden': return s.alive && s.hand.length >= limit(st) ? m.pts : 0;
    case 'exhaust': return st.stockpile.length === 0 ? m.pts : 0;
    case 'salvage': return st.wreckage.reduce((a, w) => a + wreckValue(w), 0) >= 5 ? m.pts : 0;
    case 'takeNothing': return !f.wreckEver ? m.pts : 0;
    case 'noOneLeft': return st.seats.every(x => x.alive) ? m.pts : 0;
    case 'ingenuity': return s.alive && s.hand.filter(c => suitOf(c) === 'D').length >= 3 ? m.pts : 0;
    default: return m.hold ? (holds(m.hold) ? m.pts : 0) : 0;
  }
}
export function scoreGame(st) {
  const players = st.seats.map(s => {
    const res = s.missions.map(mid => ({ mid, pts: missionDone(st, s.i, mid) }));
    const best = [...res].sort((a, b) => b.pts - a.pts).slice(0, 2);
    return { seat: s.i, missions: res, total: best.reduce((a, b) => a + b.pts, 0) };
  });
  const chron = Object.keys(st.chronicle).length * 2;
  const ending = st.companion === 'H12' ? 'wife' : 'alone';
  return { players, chronicle: chron, ending, total: chron + players.reduce((a, p) => a + p.total, 0) };
}

export function clone(st) { return JSON.parse(JSON.stringify(st)); }
