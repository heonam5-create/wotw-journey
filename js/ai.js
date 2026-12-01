// AI 동료 — 휴리스틱 판단
import { suitOf, rankOf, coverValue, missionById } from './data.js';
import { limit, alive, canHide, hideChance, canFlee, canSacrifice, curateAboard, strikeDamage, canStrikeWith,
  wreckValue, spendableCompanion, tapOptions, canTap, availableCover } from './engine.js';

export function worth(st, seat, id) {
  const s = suitOf(id), r = rankOf(id);
  let w;
  if (id === 'D1') w = 40; else if (id === 'C1') w = 45;
  else if (r >= 11) w = (r === 11 ? 15 : 18) + (s === 'D' ? 5 : 0);
  else w = s === 'D' ? r * 1.7 : r;
  if (id === 'C10' && curateAboard(st)) w += 25;
  const me = st.seats[seat];
  if (me && me.missions.some(m => missionById(m).hold === id)) w += 15;
  return w;
}

// 최소 손실 방어 조합
export function bestCover(st, seat, need) {
  const s = st.seats[seat];
  const items = s.hand.map(c => ({ kind: 'card', id: c, v: coverValue(c), cost: worth(st, seat, c) }));
  st.wreckage.forEach(w => items.push({ kind: 'wreck', id: w, v: wreckValue(w), cost: wreckValue(w) * 0.75 }));
  if (spendableCompanion(st)) items.push({ kind: 'comp', id: st.companion, v: 10, cost: st.companion === 'H12' ? 60 : 30 });
  const n = Math.min(items.length, 14);
  let best = null;
  for (let m = 1; m < (1 << n); m++) {
    let v = 0, c = 0;
    for (let k = 0; k < n; k++) if (m & (1 << k)) { v += items[k].v; c += items[k].cost; }
    if (v < need) continue;
    const score = c + (v - need) * 0.3;
    if (!best || score < best.score) best = { score, m };
  }
  if (!best) return null;
  const out = { type: 'cover', cards: [], wreck: [], companion: false };
  for (let k = 0; k < n; k++) if (best.m & (1 << k)) {
    const it = items[k];
    if (it.kind === 'card') out.cards.push(it.id); else if (it.kind === 'wreck') out.wreck.push(it.id); else out.companion = true;
  }
  return out;
}

function strikeOptions(st, seat) {
  const s = st.seats[seat], out = [];
  for (const c of s.hand) {
    if (!canStrikeWith(c)) continue;
    if (rankOf(c) === 13) for (let r = 2; r <= 10; r++) out.push({ card: c, rally: r, dmg: strikeDamage(c, r) });
    else out.push({ card: c, dmg: strikeDamage(c) });
  }
  return out;
}

export function bestStrike(st, seat) {
  const e = st.encounter, s = st.seats[seat];
  const opts = strikeOptions(st, seat);
  if (!opts.length) {
    return { type: 'pass' };
  }
  const w = o => worth(st, seat, o.card);
  const direct = opts.filter(o => o.dmg === e.rem).sort((a, b) => w(a) - w(b));
  if (direct.length) return act(direct[0]);
  const kill = opts.filter(o => o.dmg > e.rem && o.card !== 'D1').sort((a, b) => w(a) - w(b) || a.dmg - b.dmg);
  if (kill.length) return act(kill[0]);
  const fmGone = fmDefeated(st);
  if (opts.some(o => o.card === 'D1') && (rankOf(e.card) === 1 || (fmGone && (20 >= e.rem || e.atk >= 12)))) return act(opts.find(o => o.card === 'D1'));
  // 처치 불가: 퀸으로 피난처
  const party = alive(st).length;
  const queen = opts.filter(o => rankOf(o.card) === 12).sort((a, b) => w(a) - w(b));
  if (queen.length && (party > 1 || e.atk >= 9)) return act(queen[0]);
  // 재집결: 약한 ♣로 길가의 강한 카드 회수
  const lowClub = s.hand.filter(c => suitOf(c) === 'C' && rankOf(c) <= 4 && rankOf(c) > 1).sort((a, b) => rankOf(a) - rankOf(b))[0];
  const bestWay = [...st.wayside].filter(c => c !== lowClub).sort((a, b) => worth(st, seat, b) - worth(st, seat, a))[0];
  const maxDmg = Math.max(...opts.map(o => o.dmg));
  if (lowClub && bestWay && worth(st, seat, bestWay) >= 16 && maxDmg < e.rem / 3) return { type: 'regroup', card: lowClub, take: bestWay };
  // 남은 체력을 직격 가능하게 만드는 타격 우선, 아니면 효율
  const rest = opts.filter(o => o.card !== 'D1' && !(rankOf(o.card) === 13 && o.rally !== 10));
  const pool = rest.length ? rest : opts;
  pool.sort((a, b) => (b.dmg / (w(b) + 2)) - (a.dmg / (w(a) + 2)) || b.dmg - a.dmg);
  return act(pool[0]);
  function act(o) { return o.rally ? { type: 'strike', card: o.card, rally: o.rally } : { type: 'strike', card: o.card }; }
}

export const fmDefeated = st => st.removed.includes('S1') || st.wreckage.includes('S1');

function partyPower(st) {
  let dmg = 0, minCover = Infinity;
  const wreck = st.wreckage.reduce((a, w) => a + wreckValue(w), 0);
  for (const s of alive(st)) {
    const ds = strikeOptions(st, s.i).filter(o => !(rankOf(o.card) === 13 && o.rally !== 10)).map(o => o.dmg).sort((a, b) => b - a);
    dmg += ds.slice(0, 3).reduce((a, b) => a + b, 0);
    minCover = Math.min(minCover, s.hand.reduce((a, c) => a + coverValue(c), 0) + wreck / Math.max(1, alive(st).length));
  }
  return { dmg, minCover };
}

export function battleChoice(st, seat) {
  const e = st.encounter;
  const me = st.seats[seat];
  if (canSacrifice(st) && !me.missions.includes('keepCurate') && (e.atk >= 6 || rankOf(e.card) >= 9)) return { type: 'sacrifice' };
  const front = st.seats[e.front];
  const frontBest = Math.max(0, ...strikeOptions(st, e.front).map(o => o.dmg));
  if (e.noCounter) {
    if (canHide(st) && hideChance(st) >= 0.7) return { type: 'hide' };
    return { type: 'fight' };
  }
  if (frontBest >= e.rem) return { type: 'fight' };
  if (canHide(st) && hideChance(st) >= 0.6) return { type: 'hide' };
  const { dmg, minCover } = partyPower(st);
  const coverOK = minCover >= e.atk * 1.4;
  const rounds = Math.max(1, Math.ceil(e.rem / Math.max(1, dmg / Math.max(1, alive(st).length * 1.5))));
  if (dmg >= e.rem && (coverOK || rounds <= 1)) return { type: 'fight' };
  if (canFlee(st) && st.journey.length > 1) return { type: 'flee' };
  if (canHide(st) && hideChance(st) >= 0.4) return { type: 'hide' };
  if (canFlee(st)) return { type: 'flee' };
  return { type: 'fight' };
}

export function refugeChoice(st, seat) {
  const s = st.seats[seat];
  if (s.hand.length < limit(st) && st.stockpile.length) return { type: 'forage' };
  if (st.wayside.length) {
    const best = [...st.wayside].sort((a, b) => worth(st, seat, b) - worth(st, seat, a))[0];
    if (worth(st, seat, best) >= 6 || st.stockpile.length < 6) return { type: 'recover', card: best };
  }
  return { type: 'pass' };
}

export function aiAction(st, seat) {
  const p = st.pending;
  if (!p || p.seat !== seat) return null;
  const s = st.seats[seat];
  switch (p.type) {
    case 'flip': return { type: 'flip' };
    case 'refuge': return refugeChoice(st, seat);
    case 'battle': return battleChoice(st, seat);
    case 'strike': return bestStrike(st, seat);
    case 'retrieve': {
      const opts = st.wayside.filter(w => suitOf(w) === p.suit && w !== st.encounter?._pendingDmg?.card);
      opts.sort((a, b) => worth(st, seat, b) - worth(st, seat, a));
      return opts.length ? { type: 'retrieve', card: opts[0] } : { type: 'skip' };
    }
    case 'cover': return bestCover(st, seat, p.need) || { type: 'cover', cards: [...s.hand], wreck: [...st.wreckage], companion: spendableCompanion(st) };
    case 'discard': {
      if (!s.hand.length) return { type: 'discard', companion: true };
      const c = [...s.hand].sort((a, b) => worth(st, seat, a) - worth(st, seat, b))[0];
      return { type: 'discard', card: c };
    }
    case 'pickExtra': {
      const c = [...p.cands].sort((a, b) => st.seats[b].hand.length - st.seats[a].hand.length);
      return { type: 'pickExtra', target: c[0] };
    }
  }
  return null;
}

// AI 좌석의 무료 행동 (탭, 고기 칼, 박테리아)
export function aiFree(st, isAI) {
  const p = st.pending; if (!p || st.result) return null;
  for (const s of alive(st)) {
    if (!isAI(s.i)) continue;
    for (const b of tapOptions(st, s.i)) {
      const r = canTap(st, s.i, b);
      if (r.refuge && p.left < 2) continue;
      return { seat: s.i, action: { type: 'tap', beat: b } };
    }
    if (curateAboard(st) && !st.settings.pledge && s.hand.includes('C10') && !s.missions.includes('keepCurate') && !s.missions.includes('takeCurate')
      && ['flip', 'refuge', 'battle'].includes(p.type)) {
      if (!(s.missions.includes('dispatchCurate') && st.location !== 'H10' && !st.encounter && st.journey.length > 6))
        return { seat: s.i, action: { type: 'chopper' } };
    }
    const e = st.encounter;
    if (e && s.hand.includes('C1') && ['battle', 'strike'].includes(p.type)) {
      const fm = rankOf(e.card) === 1;
      const keep = s.missions.includes('holdBacteria');
      const dire = alive(st).some(x => availableCover(st, x.i) < e.atk);
      if ((fm && e.rem >= 24) || (!keep && !fm && e.rem >= 20 && !e.noCounter && (fmDefeated(st) || dire))) return { seat: s.i, action: { type: 'bacteria' } };
    }
  }
  return null;
}
