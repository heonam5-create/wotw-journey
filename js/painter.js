// 1898년 『우주전쟁』 삽화풍 일러스트 엔진 — SVG로 장면을 그립니다.
// 카드 52장 (아르누보 틀 + 장면)과 타이틀 화면에 사용됩니다.

// ── 유틸 ──
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const f = n => Math.round(n * 10) / 10;
let UID = 0; const uid = p => p + (++UID);

// ── 팔레트 (빅토리아 석판화 톤) ──
export const PAL = {
  ink: '#1d130d', inkSoft: '#3a2618', bone: '#efe2c2', cream: '#e8d7ad', gold: '#b8862c', gold2: '#e2b450',
  ember: '#e8642a', flame: '#f7a634', flameHi: '#ffe3a0', blood: '#8a1a0c', rust: '#a2391c', teal: '#2f4a4a', night: '#17202a',
  weed: '#b3241c', sage: '#7f8f6a', smoke: '#2a2420', mars: '#d2442a',
};

// ── 하늘 ──
function sky(W, H, stops, o = {}) {
  const id = uid('sky');
  let s = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([p, c]) => `<stop offset="${p}" stop-color="${c}"/>`).join('')}</linearGradient></defs>`;
  s += `<rect width="${W}" height="${H}" fill="url(#${id})"/>`;
  if (o.glow) { const g = uid('g'); s += `<defs><radialGradient id="${g}"><stop offset="0" stop-color="${o.glow[3] || '#ffd08a'}" stop-opacity=".9"/><stop offset="1" stop-color="${o.glow[3] || '#ffd08a'}" stop-opacity="0"/></radialGradient></defs><circle cx="${o.glow[0]}" cy="${o.glow[1]}" r="${o.glow[2]}" fill="url(#${g})"/>`; }
  if (o.stars) { const r = rng(o.stars); for (let k = 0; k < 60; k++) s += `<circle cx="${f(r() * W)}" cy="${f(r() * H * .55)}" r="${f(.6 + r() * 1.3)}" fill="#f3e6c4" opacity="${f(.3 + r() * .6)}"/>`; }
  if (o.mars) s += `<circle cx="${o.mars[0]}" cy="${o.mars[1]}" r="${o.mars[2]}" fill="${PAL.mars}"/><circle cx="${o.mars[0]}" cy="${o.mars[1]}" r="${o.mars[2] * 2.6}" fill="${PAL.mars}" opacity=".18"/>`;
  if (o.moon) s += `<circle cx="${o.moon[0]}" cy="${o.moon[1]}" r="${o.moon[2]}" fill="#f1e4c0" opacity=".95"/>`;
  if (o.sun) s += `<circle cx="${o.sun[0]}" cy="${o.sun[1]}" r="${o.sun[2]}" fill="#fff0c4"/><circle cx="${o.sun[0]}" cy="${o.sun[1]}" r="${o.sun[2] * 2.2}" fill="#ffe2a0" opacity=".35"/>`;
  // 판화 해칭
  s += hatch(W, H * (o.hatchH || .6), o.hatchOp ?? .1);
  return s;
}
function hatch(W, H, op) { const id = uid('h'); return `<defs><pattern id="${id}" width="6" height="5" patternUnits="userSpaceOnUse"><path d="M0 2.5H6" stroke="#1d130d" stroke-width=".7"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#${id})" opacity="${op}"/>`; }

// ── 지형 ──
function hills(W, y, amp, color, seed, o = {}) {
  const r = rng(seed); let d = `M0 ${y}`; const n = o.n || 5;
  for (let k = 0; k <= n; k++) { const x = W * k / n, yy = y - r() * amp; d += ` Q${f(x - W / n / 2)} ${f(yy - amp * .4)} ${f(x)} ${f(yy)}`; }
  d += ` L${W} ${o.bottom || 2000} L0 ${o.bottom || 2000}Z`;
  return `<path d="${d}" fill="${color}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="1.5"` : ''}/>`;
}
function ground(W, y, color, H = 2000) { return `<rect x="0" y="${y}" width="${W}" height="${H}" fill="${color}"/>`; }
function river(W, y, h, c1, c2) { const id = uid('rv'); return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect x="0" y="${y}" width="${W}" height="${h}" fill="url(#${id})"/>` + Array.from({ length: 10 }, (_, k) => `<path d="M${f(20 + k * 53)} ${f(y + 8 + (k % 3) * h / 4)}h${f(26 + (k % 4) * 6)}" stroke="#f3e0b0" stroke-width="1.2" opacity=".35"/>`).join(''); }

// ── 건물 ──
function houses(x0, x1, base, h, color, seed, o = {}) {
  const r = rng(seed); let s = '', x = x0;
  while (x < x1) {
    const w = 34 + r() * 46, hh = h * (.6 + r() * .55), roof = 14 + r() * 20;
    s += `<path d="M${f(x)} ${base}V${f(base - hh)}L${f(x + w / 2)} ${f(base - hh - roof)}L${f(x + w)} ${f(base - hh)}V${base}Z" fill="${color}"/>`;
    if (r() < .7) s += `<rect x="${f(x + w * .7)}" y="${f(base - hh - roof * .8)}" width="6" height="${f(roof * .8)}" fill="${color}"/>`;
    if (o.lit) for (let k = 0; k < 2; k++) if (r() < .6) s += `<rect x="${f(x + 6 + k * w * .45)}" y="${f(base - hh * .6)}" width="7" height="9" fill="${o.lit}" opacity=".85"/>`;
    if (o.ruin && r() < .5) s += `<path d="M${f(x + w * .2)} ${f(base - hh - roof)}l${f(w * .3)} ${f(roof * 1.4)}l${f(w * .3)} -${f(roof * .9)}Z" fill="${o.ruin}"/>`;
    x += w + 2 + r() * 6;
  }
  return s;
}
function spire(x, base, h, color) { return `<path d="M${x - 14} ${base}V${base - h * .55}H${x + 14}V${base}Z M${x - 14} ${base - h * .55}L${x} ${base - h}L${x + 14} ${base - h * .55}Z" fill="${color}"/>`; }
function pines(x0, x1, base, h, color, seed) {
  const r = rng(seed); let s = '';
  for (let x = x0; x < x1; x += 18 + r() * 22) { const hh = h * (.6 + r() * .6); s += `<path d="M${f(x)} ${base}L${f(x - hh * .18)} ${base}L${f(x - 2)} ${f(base - hh)}L${f(x + hh * .18)} ${base}Z" fill="${color}"/><rect x="${f(x - 1.5)}" y="${f(base - 4)}" width="3" height="8" fill="${color}"/>`; }
  return s;
}
function roundTrees(x0, x1, base, h, color, seed) {
  const r = rng(seed); let s = '';
  for (let x = x0; x < x1; x += 30 + r() * 40) { const hh = h * (.6 + r() * .5); s += `<rect x="${f(x - 2)}" y="${f(base - hh * .5)}" width="4" height="${f(hh * .5)}" fill="${color}"/><ellipse cx="${f(x)}" cy="${f(base - hh * .65)}" rx="${f(hh * .32)}" ry="${f(hh * .38)}" fill="${color}"/>`; }
  return s;
}
function bridge(x0, x1, y, h, color, n = 4) {
  const w = (x1 - x0) / n; let d = `M${x0} ${y - h}H${x1}V${y + 30}H${x0}Z`;
  let s = `<path d="${d}" fill="${color}"/>`;
  for (let k = 0; k < n; k++) s += `<path d="M${f(x0 + k * w + w * .12)} ${y + 31}V${f(y - h * .1)}A${f(w * .38)} ${f(h * .7)} 0 0 1 ${f(x0 + k * w + w * .88)} ${f(y - h * .1)}V${y + 31}Z" fill="#000" opacity=".55"/>`;
  return s;
}
function observatory(x, base, s, color, slit = '#f7d48a') {
  return `<g transform="translate(${x},${base}) scale(${s})"><rect x="-70" y="-60" width="140" height="60" fill="${color}"/><path d="M-62 -60A62 62 0 0 1 62 -60Z" fill="${color}"/><path d="M-6 -121L10 -121L14 -62L-10 -62Z" fill="${slit}" opacity=".8"/><rect x="-20" y="-40" width="14" height="40" fill="${slit}" opacity=".5"/></g>`;
}

// ── 불 · 연기 · 광선 ──
let FX_DEFS = '';
function fxDefs() { return `<defs><filter id="blur6"><feGaussianBlur stdDeviation="6"/></filter><filter id="blur3"><feGaussianBlur stdDeviation="3"/></filter><filter id="blur12"><feGaussianBlur stdDeviation="12"/></filter></defs>`; }
function fire(x, base, w, h, seed, o = {}) {
  const r = rng(seed); let s = `<g${o.cls ? ` class="${o.cls}"` : ''}>`;
  s += `<ellipse cx="${x}" cy="${base - h * .3}" rx="${w * .8}" ry="${h * .6}" fill="${PAL.ember}" opacity=".35" filter="url(#blur12)"/>`;
  for (let k = 0; k < 11; k++) {
    const cx = x + (r() - .5) * w, hh = h * (.4 + r() * .7), ww = w * (.12 + r() * .2);
    s += `<path d="M${f(cx - ww)} ${base}C${f(cx - ww)} ${f(base - hh * .5)} ${f(cx - ww * .2)} ${f(base - hh * .7)} ${f(cx + (r() - .5) * ww)} ${f(base - hh)}C${f(cx + ww * .3)} ${f(base - hh * .6)} ${f(cx + ww)} ${f(base - hh * .45)} ${f(cx + ww)} ${base}Z" fill="${k % 3 === 0 ? PAL.flameHi : k % 2 ? PAL.flame : PAL.ember}" opacity=".92"/>`;
  }
  return s + '</g>';
}
function smoke(x, y, r0, color, seed, n = 7, op = .75, cls = '') {
  const r = rng(seed); let s = `<g filter="url(#blur6)"${cls ? ` class="${cls}"` : ''}>`;
  for (let k = 0; k < n; k++) s += `<circle cx="${f(x + (r() - .5) * r0 * 2.2)}" cy="${f(y - k * r0 * .5 + (r() - .5) * r0)}" r="${f(r0 * (.6 + r() * .7))}" fill="${color}" opacity="${f(op * (.6 + r() * .4))}"/>`;
  return s + '</g>';
}
function beam(x1, y1, x2, y2, cls = '') {
  return `<g${cls ? ` class="${cls}"` : ''}><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${PAL.flame}" stroke-width="16" opacity=".35" filter="url(#blur6)"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fff4d0" stroke-width="3.5"/><circle cx="${x2}" cy="${y2}" r="16" fill="${PAL.flameHi}" filter="url(#blur3)"/></g>`;
}

// ── 화성인 기계 ──
// 삼각대 전투 기계 — 발판 중심 x, 지면 y, 크기 s
function tripod(x, gy, s, color = PAL.ink, o = {}) {
  // 알빔 코헤아(1906) 풍: 고깔 두건 + 둥근 두 눈 + 가늘고 긴 마디 다리 + 늘어진 촉수
  const hx = x, hy = gy - 360 * s;
  const lw = o.lw || 1, sw = f(3.2 * s * lw), r = rng(Math.round(x * 7 + gy));
  let g = `<g${o.cls ? ` class="${o.cls}"` : ''} stroke-linecap="round" stroke-linejoin="round">`;
  const leg = (kx, ky, fx) => {
    const kneeX = hx + kx * s, kneeY = hy + ky * s, footX = x + fx * s;
    return `<path d="M${f(hx)} ${f(hy + 16 * s)}L${f(kneeX)} ${f(kneeY)}L${f(footX)} ${gy}" stroke="${color}" stroke-width="${sw}" fill="none"/>`
      + `<path d="M${f(hx + 2 * s)} ${f(hy + 16 * s)}L${f(kneeX + 3 * s)} ${f(kneeY)}" stroke="${color}" stroke-width="${f(1.2 * s)}" fill="none" opacity=".7"/>`
      + `<circle cx="${f(kneeX)}" cy="${f(kneeY)}" r="${f(6 * s * lw)}" fill="${color}"/><circle cx="${f(footX)}" cy="${gy}" r="${f(5 * s)}" fill="${color}"/>`;
  };
  g += leg(-110, 160, -175) + leg(95, 150, 160) + leg(-12, 210, 20);
  // 촉수: 가는 철사처럼 여러 가닥 늘어짐
  for (let k = 0; k < 14; k++) {
    const sx = hx + (-34 + k * 5) * s, len = (90 + r() * 140) * s, sway = (r() - .5) * 60 * s;
    g += `<path d="M${f(sx)} ${f(hy + 20 * s)}C${f(sx + sway * .3)} ${f(hy + 20 * s + len * .35)} ${f(sx - sway)} ${f(hy + 20 * s + len * .7)} ${f(sx + sway * .6)} ${f(hy + 20 * s + len)}" stroke="${color}" stroke-width="${f((.8 + r() * 1.2) * s * lw)}" fill="none" opacity="${f(.65 + r() * .35)}"/>`;
  }
  // 몸통 + 고깔 두건(넓은 챙)
  g += `<ellipse cx="${hx}" cy="${f(hy + 8 * s)}" rx="${f(36 * s)}" ry="${f(20 * s)}" fill="${color}"/>`;
  g += `<path d="M${f(hx - 70 * s)} ${f(hy - 6 * s)}Q${hx} ${f(hy - 22 * s)} ${f(hx + 70 * s)} ${f(hy - 6 * s)}Q${hx} ${f(hy + 4 * s)} ${f(hx - 70 * s)} ${f(hy - 6 * s)}Z" fill="${color}"/>`;
  g += `<path d="M${f(hx - 34 * s)} ${f(hy - 14 * s)}Q${f(hx - 20 * s)} ${f(hy - 58 * s)} ${hx} ${f(hy - 70 * s)}Q${f(hx + 20 * s)} ${f(hy - 58 * s)} ${f(hx + 34 * s)} ${f(hy - 14 * s)}Z" fill="${color}"/>`;
  g += `<circle cx="${hx}" cy="${f(hy - 72 * s)}" r="${f(4 * s)}" fill="${color}"/><path d="M${hx} ${f(hy - 76 * s)}V${f(hy - 92 * s)}" stroke="${color}" stroke-width="${f(1.6 * s)}"/>`;
  // 두 눈 (밝은 원 + 동공)
  const eyeC = o.eye || '#f2e6c8';
  for (const ex of [-14, 14]) g += `<circle cx="${f(hx + ex * s)}" cy="${f(hy + 6 * s)}" r="${f(8 * s)}" fill="${eyeC}"/><circle cx="${f(hx + ex * s + 2 * s)}" cy="${f(hy + 7 * s)}" r="${f(3.4 * s)}" fill="${color}"/>`;
  // 열선 발사관 (긴 막대)
  g += `<path d="M${f(hx + 20 * s)} ${f(hy - 4 * s)}L${f(hx + 60 * s)} ${f(hy - 40 * s)}" stroke="${color}" stroke-width="${f(2.4 * s)}"/><path d="M${f(hx + 48 * s)} ${f(hy - 46 * s)}L${f(hx + 120 * s)} ${f(hy - 30 * s)}" stroke="${color}" stroke-width="${f(7 * s)}"/><circle cx="${f(hx + 122 * s)}" cy="${f(hy - 30 * s)}" r="${f(4.5 * s)}" fill="${PAL.flameHi}"/>`;
  if (o.cage) g += `<path d="M${f(hx - 40 * s)} ${f(hy + 30 * s)}l${f(-8 * s)} ${f(66 * s)}h${f(48 * s)}l${f(-6 * s)} ${f(-66 * s)}" stroke="${color}" stroke-width="${f(2.4 * s)}" fill="${color}" fill-opacity=".2"/>` + [0, 1, 2, 3].map(k => `<path d="M${f(hx - 45 * s + k * 13 * s)} ${f(hy + 34 * s)}v${f(60 * s)}" stroke="${color}" stroke-width="${f(1.6 * s)}"/>`).join('') + `<circle cx="${f(hx - 30 * s)}" cy="${f(hy + 70 * s)}" r="${f(6 * s)}" fill="${color}"/><circle cx="${f(hx - 14 * s)}" cy="${f(hy + 74 * s)}" r="${f(6 * s)}" fill="${color}"/>`;
  g += '</g>';
  return { svg: g, muzzle: [hx + 124 * s, hy - 30 * s], head: [hx, hy] };
}
function fallenTripod(x, gy, s, color) {
  return `<g transform="translate(${x},${gy}) scale(${s})"><path d="M-120 0C-130 -40 -80 -70 -30 -66C20 -62 60 -30 56 0Z" fill="${color}"/><path d="M40 -10L180 -60L260 0M-100 -8L-220 -40L-300 0M0 -20L60 -120L150 -150" stroke="${color}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M-60 -4q-20 30 10 40q20 10 0 30" stroke="${color}" stroke-width="3" fill="none"/></g>`;
}
function cylinder(x, y, s, o = {}) {
  const glow = o.glow ?? true;
  return `<g transform="translate(${x},${y}) rotate(${o.rot ?? -18}) scale(${s})">
    <rect x="-120" y="-46" width="200" height="92" fill="#5b4a3a"/><rect x="-120" y="-46" width="200" height="92" fill="url(#cylShade)"/>
    ${[-90, -55, -20, 15, 50].map(k => `<path d="M${k} -46v92" stroke="#2a1f16" stroke-width="2" opacity=".6"/>`).join('')}
    <ellipse cx="80" cy="0" rx="22" ry="46" fill="#7d6650" stroke="#2a1f16" stroke-width="3"/>
    ${glow ? `<ellipse cx="82" cy="0" rx="12" ry="34" fill="${PAL.flameHi}" opacity=".9"/><ellipse cx="86" cy="0" rx="40" ry="70" fill="${PAL.flame}" opacity=".35" filter="url(#blur6)"/>` : ''}
    ${o.thread ? [0, 1, 2, 3].map(k => `<ellipse cx="${80 - k * 6}" cy="0" rx="${22 - k * 2}" ry="${46 - k * 3}" fill="none" stroke="#e8c98a" stroke-width="1.5" opacity=".6"/>`).join('') : ''}
  </g>`;
}
const CYL_DEF = `<defs><linearGradient id="cylShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8c98a" stop-opacity=".35"/><stop offset=".4" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient></defs>`;
function pit(x, y, w, o = {}) {
  return `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * .22}" fill="#2a1a10"/><path d="M${x - w * 1.25} ${y + 8}Q${x - w} ${y - w * .3} ${x - w * .6} ${y - w * .12}L${x + w * .6} ${y - w * .12}Q${x + w} ${y - w * .3} ${x + w * 1.25} ${y + 8}Z" fill="#6e4f30" opacity=".85"/>${o.glow ? `<ellipse cx="${x}" cy="${y - 4}" rx="${w * .7}" ry="${w * .14}" fill="${o.glow}" opacity=".55" filter="url(#blur6)"/>` : ''}`;
}
function martian(x, y, s, color = '#4a3a2e') {
  let g = `<g transform="translate(${x},${y}) scale(${s})"><defs><radialGradient id="mbody" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#7a6452"/><stop offset=".6" stop-color="${color}"/><stop offset="1" stop-color="#1e140e"/></radialGradient></defs>`;
  for (const side of [-1, 1]) for (let k = 0; k < 8; k++) {
    const sx = side * (14 + k * 2), w = 2.5 + (k % 3);
    g += `<path d="M${sx} 46C${f(sx + side * (20 + k * 9))} ${f(80 + k * 6)} ${f(sx + side * (4 + k * 14))} ${f(130 + k * 8)} ${f(sx + side * (30 + k * 12))} ${f(170 + (k % 4) * 16)}" stroke="#2a1e16" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  }
  g += `<path d="M-66 14C-74 -60 -40 -100 0 -100C42 -100 76 -60 68 14C64 46 38 56 0 56C-38 56 -62 46 -66 14Z" fill="url(#mbody)" stroke="#1e140e" stroke-width="3"/>`;
  g += [[-50, -40, 20], [-20, -60, 30], [30, -58, 26], [54, -30, 18]].map(([a1, b1, l]) => `<path d="M${a1} ${b1}q${l / 2} -8 ${l} 2" stroke="#2a1e16" stroke-width="2" fill="none" opacity=".7"/>`).join('');
  g += [[-44, -10, 30], [-50, 20, 26], [40, 22, 28], [-6, -50, 24]].map(([a1, b1, l]) => `<path d="M${a1} ${b1}q${l / 3} 6 ${l} -2" stroke="#2a1e16" stroke-width="2.5" fill="none" opacity=".6"/>`).join('');
  for (const ex of [-28, 28]) g += `<ellipse cx="${ex}" cy="4" rx="23" ry="19" fill="#0e0604"/><ellipse cx="${ex + 2}" cy="7" rx="4" ry="6" fill="${PAL.ember}"/><ellipse cx="${ex}" cy="6" rx="22" ry="17" fill="${PAL.ember}" opacity=".18" filter="url(#blur3)"/>`;
  g += `<path d="M-50 -18L-10 -8M50 -18L10 -8" stroke="#0e0604" stroke-width="5" stroke-linecap="round"/>`;
  return g + '</g>';
}
function handlingMachine(x, y, s, color = PAL.ink) {
  let g = `<g transform="translate(${x},${y}) scale(${s})">`;
  for (let k = 0; k < 5; k++) { const dx = -110 + k * 55; g += `<path d="M${dx * .4} 0L${dx} -40L${dx * 1.2} 60" stroke="${color}" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`; }
  g += `<ellipse cx="0" cy="-10" rx="80" ry="34" fill="${color}"/><path d="M-60 -30Q0 -70 60 -30" fill="${color}"/>`;
  g += `<path d="M60 -20L120 -70L160 -50M50 -10L130 -20L150 10M-60 -20L-120 -80L-150 -60" stroke="${color}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
  g += `<circle cx="40" cy="-26" r="7" fill="${PAL.flame}"/>`;
  return g + '</g>';
}
function flyingMachine(x, y, s, color = PAL.ink) {
  return `<g transform="translate(${x},${y}) scale(${s})"><path d="M-180 0Q-60 -40 0 -36Q60 -40 180 0Q60 -12 0 -10Q-60 -12 -180 0Z" fill="${color}"/><ellipse cx="0" cy="-24" rx="38" ry="16" fill="${color}"/><path d="M-120 -6l-30 22M120 -6l30 22" stroke="${color}" stroke-width="4"/><circle cx="16" cy="-26" r="5" fill="${PAL.flame}"/></g>`;
}
function excavator(x, y, s, color = PAL.ink) {
  let g = `<g transform="translate(${x},${y}) scale(${s})"><rect x="-90" y="-50" width="180" height="50" rx="20" fill="${color}"/>`;
  g += `<path d="M80 -30L160 -110L220 -60L190 0M-80 -30L-150 -100L-200 -40" stroke="${color}" stroke-width="10" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
  g += `<path d="M180 -6l20 12l-24 6M-205 -40l-14 24l24 0" stroke="${color}" stroke-width="6" fill="none"/>`;
  for (let k = 0; k < 4; k++) g += `<circle cx="${-60 + k * 40}" cy="0" r="12" fill="${color}"/>`;
  return g + '</g>';
}

// ── 사람 실루엣 (빅토리아 시대 복장) ──
function man(x, y, s, color = PAL.ink, o = {}) {
  const hat = o.hat || 'bowler';
  let g = `<g transform="translate(${x},${y}) scale(${o.flip ? -s : s},${s})">`;
  g += `<path d="M-11 -62C-12 -40 -13 -20 -14 0H-4L0 -44L4 0H14C13 -20 12 -40 11 -62Z" fill="${color}"/>`;
  const coat = o.coat === 'long' ? 'M-19 -116C-23 -100 -22 -70 -26 -28H26C22 -70 23 -100 19 -116Q0 -122 -19 -116Z'
    : o.coat === 'cassock' ? 'M-18 -116C-22 -90 -24 -40 -28 0H28C24 -40 22 -90 18 -116Q0 -122 -18 -116Z'
    : 'M-19 -116C-22 -100 -20 -76 -21 -54H21C20 -76 22 -100 19 -116Q0 -122 -19 -116Z';
  g += `<path d="${coat}" fill="${color}"/><path d="M-7 -121Q0 -112 7 -121L6 -116H-6Z" fill="${color}"/>`;
  g += `<path d="M-6 -124Q-10 -132 -9 -138Q-8 -146 0 -146Q8 -146 9 -138Q10 -132 6 -124Q0 -120 -6 -124Z" fill="${color}"/>`;
  if (hat === 'bowler') g += `<path d="M-15 -140Q0 -137 15 -140" stroke="${color}" stroke-width="3" fill="none"/><path d="M-9 -140Q-10 -156 0 -156Q10 -156 9 -140Z" fill="${color}"/>`;
  if (hat === 'top') g += `<path d="M-15 -141Q0 -138 15 -141" stroke="${color}" stroke-width="3" fill="none"/><path d="M-9 -140L-10 -164H10L9 -140Z" fill="${color}"/>`;
  if (hat === 'cap') g += `<path d="M-10 -140Q0 -152 10 -141L18 -139H-10Z" fill="${color}"/>`;
  if (hat === 'helmet') g += `<path d="M-12 -138Q-11 -160 0 -162Q11 -160 12 -138Z" fill="${color}"/><path d="M-15 -138H15" stroke="${color}" stroke-width="3"/><circle cx="0" cy="-163" r="3" fill="${color}"/>`;
  if (hat === 'clergy') g += `<path d="M-18 -140Q0 -136 18 -140" stroke="${color}" stroke-width="3.5" fill="none"/><path d="M-10 -140Q-10 -150 0 -151Q10 -150 10 -140Z" fill="${color}"/><path d="M-5 -120H5" stroke="#efe2c2" stroke-width="3"/>`;
  const A = (x1, y1, ex, ey, x2, y2) => `<path d="M${x1} ${y1}Q${ex} ${ey} ${x2} ${y2}" stroke="${color}" stroke-width="7.5" fill="none" stroke-linecap="round"/>`;
  const L = A(-17, -112, -26, -90, -22, -66), R = A(17, -112, 26, -90, 22, -66);
  const arm = o.arm || 'down';
  if (arm === 'down') g += L + R;
  if (arm === 'point') g += L + A(17, -112, 34, -118, 56, -134);
  if (arm === 'raise') g += A(-17, -112, -34, -130, -36, -162) + A(17, -112, 34, -130, 36, -162);
  if (arm === 'gun') g += L + A(17, -112, 34, -116, 50, -118) + `<path d="M48 -122h16v5h-12v8h-5Z" fill="${color}"/>`;
  if (arm === 'rifle') g += A(-17, -112, -6, -98, 8, -102) + A(17, -112, 24, -100, 22, -96) + `<path d="M-30 -86L72 -128" stroke="${color}" stroke-width="5"/>`;
  if (arm === 'sword') g += L + A(17, -112, 30, -94, 36, -76) + `<path d="M36 -76L62 -8" stroke="${color}" stroke-width="3"/>`;
  if (arm === 'glass') g += A(-17, -112, -18, -126, -6, -132) + A(17, -112, 18, -126, 6, -132) + `<rect x="-11" y="-138" width="22" height="10" rx="3" fill="${color}"/>`;
  if (arm === 'pray') g += A(-17, -112, -14, -100, -2, -104) + A(17, -112, 14, -100, 2, -104);
  if (arm === 'paper') g += L + A(17, -112, 30, -100, 30, -84) + `<path d="M24 -96L46 -90L42 -66L20 -72Z" fill="#efe2c2" stroke="${color}" stroke-width="2"/>`;
  return g + '</g>';
}
function woman(x, y, s, color = PAL.ink, o = {}) {
  let g = `<g transform="translate(${x},${y}) scale(${o.flip ? -s : s},${s})">`;
  g += `<path d="M-12 -110Q-16 -70 -36 0H36Q16 -70 12 -110Z" fill="${color}"/><path d="M-13 -118L-12 -96H12L13 -118Z" fill="${color}"/>`;
  g += `<ellipse cx="0" cy="-130" rx="9" ry="11" fill="${color}"/><path d="M-8 -136Q0 -128 8 -136Q12 -126 6 -122Q0 -126 -6 -122Q-12 -126 -8 -136Z" fill="${color}"/>`;
  g += `<path d="M-22 -140Q0 -150 22 -140L18 -136H-18Z" fill="${color}"/><path d="M8 -146q10 -8 18 -2" stroke="${color}" stroke-width="2" fill="none"/>`;
  if (o.arm === 'gun') g += `<path d="M-13 -112L-22 -70M13 -110L44 -118" stroke="${color}" stroke-width="7" stroke-linecap="round"/><path d="M42 -122h14v5h-10v7h-4Z" fill="${color}"/>`;
  else if (o.arm === 'whip') g += `<path d="M-13 -112L-22 -70M13 -110L36 -128" stroke="${color}" stroke-width="7" stroke-linecap="round"/><path d="M36 -128Q70 -170 110 -140" stroke="${color}" stroke-width="1.8" fill="none"/>`;
  else if (o.arm === 'lamp') g += `<path d="M-13 -112L-22 -70M13 -110L30 -84" stroke="${color}" stroke-width="7" stroke-linecap="round"/><rect x="24" y="-84" width="12" height="16" fill="${PAL.flameHi}"/><circle cx="30" cy="-76" r="22" fill="${PAL.flame}" opacity=".35" filter="url(#blur6)"/>`;
  else g += `<path d="M-13 -112L-20 -70M13 -112L20 -70" stroke="${color}" stroke-width="7" stroke-linecap="round"/>`;
  return g + '</g>';
}
function crowd(x0, x1, base, s, color, seed, o = {}) {
  const r = rng(seed); let g = '';
  for (let x = x0; x < x1; x += 16 + r() * 16) {
    const hats = ['bowler', 'top', 'cap', 'bowler'];
    if (r() < .3) g += woman(x, base + r() * 6, s * (.85 + r() * .3), color, { flip: r() < .5 });
    else g += man(x, base + r() * 6, s * (.85 + r() * .3), color, { hat: hats[Math.floor(r() * 4)], arm: o.arm && r() < .5 ? o.arm : 'down', flip: r() < .5 });
  }
  return g;
}
function dog(x, y, s, color) { return `<g transform="translate(${x},${y}) scale(${s})"><path d="M-30 -20Q-10 -30 20 -24L30 -36L34 -22L40 -20L30 -12L22 -14L20 0h-5l-2 -12h-24l-4 12h-5l1 -14Q-34 -14 -30 -20Z" fill="${color}"/></g>`; }
function bird(x, y, s, color) { return `<path d="M${x - 10 * s} ${y}q${5 * s} ${-6 * s} ${10 * s} 0q${5 * s} ${-6 * s} ${10 * s} 0" stroke="${color}" stroke-width="${2 * s}" fill="none"/>`; }

// ── 인류의 기술 ──
function ironclad(x, y, s, color = PAL.ink, o = {}) {
  let g = `<g transform="translate(${x},${y}) scale(${o.flip ? -s : s},${s})">`;
  g += `<path d="M-200 0L-180 -30H170L210 -10L190 0Z" fill="${color}"/><path d="M-120 -30V-54H60V-30Z" fill="${color}"/>`;
  g += `<rect x="-90" y="-100" width="20" height="48" fill="${color}"/><rect x="-30" y="-100" width="20" height="48" fill="${color}"/><path d="M60 -46H120" stroke="${color}" stroke-width="8"/><path d="M-150 -40H-110" stroke="${color}" stroke-width="6"/><path d="M-20 -54V-140M-80 -54V-120" stroke="${color}" stroke-width="3"/>`;
  g += smokeTrail(-80, -104, -1) + smokeTrail(-20, -104, -1);
  return g + '</g>';
}
function smokeTrail(x, y, dir = -1) { return `<g filter="url(#blur6)" opacity=".7">${[0, 1, 2, 3, 4].map(k => `<circle cx="${x + dir * k * 26}" cy="${y - k * 14}" r="${12 + k * 6}" fill="#2a2420"/>`).join('')}</g>`; }
function paddleSteamer(x, y, s, color = PAL.ink) {
  return `<g transform="translate(${x},${y}) scale(${s})"><path d="M-190 0L-170 -26H160L190 -6L170 0Z" fill="${color}"/><path d="M-130 -26V-48H100V-26Z" fill="${color}"/><path d="M-50 -26A42 42 0 0 1 34 -26Z" fill="${color}"/>${[0, 1, 2, 3, 4].map(k => `<path d="M-8 -26L${-8 + Math.cos(Math.PI + k * .78) * 40} ${-26 + Math.sin(Math.PI + k * .78) * 40}" stroke="#efe2c2" stroke-width="1.5" opacity=".4"/>`).join('')}<rect x="-20" y="-120" width="18" height="74" fill="${color}"/>${smokeTrail(-12, -124, -1)}${crowd(-120, 90, -48, .22, color, 7)}</g>`;
}
function train(x, y, s, color = PAL.ink) {
  let g = `<g transform="translate(${x},${y}) scale(${s})">`;
  g += `<rect x="-60" y="-70" width="120" height="44" rx="14" fill="${color}"/><rect x="40" y="-100" width="50" height="74" fill="${color}"/><rect x="-50" y="-104" width="18" height="36" fill="${color}"/><path d="M-60 -26L-84 -6H-60Z" fill="${color}"/>`;
  for (let k = 0; k < 3; k++) g += `<rect x="${100 + k * 130}" y="-90" width="120" height="64" fill="${color}"/>` + [0, 1, 2, 3].map(w => `<rect x="${110 + k * 130 + w * 27}" y="-78" width="16" height="16" fill="${PAL.flameHi}" opacity=".7"/>`).join('');
  for (let k = 0; k < 9; k++) g += `<circle cx="${-40 + k * 55}" cy="-20" r="${k < 2 ? 18 : 12}" fill="${color}"/>`;
  g += `<g filter="url(#blur6)" opacity=".8">${[0, 1, 2, 3, 4, 5].map(k => `<circle cx="${-40 + k * 40}" cy="${-118 - k * 10}" r="${14 + k * 7}" fill="#e8dcc0"/>`).join('')}</g>`;
  return g + '</g>';
}
function fieldGun(x, y, s, color = PAL.ink, o = {}) {
  let g = `<g transform="translate(${x},${y}) scale(${o.flip ? -s : s},${s})">`;
  g += `<path d="M-10 -40L120 -72L124 -60L-6 -28Z" fill="${color}"/><path d="M-10 -34L-90 0" stroke="${color}" stroke-width="10" stroke-linecap="round"/>`;
  g += `<circle cx="0" cy="-30" r="30" fill="none" stroke="${color}" stroke-width="6"/>${[0, 1, 2, 3, 4, 5].map(k => `<path d="M0 -30L${f(Math.cos(k * 1.05) * 30)} ${f(-30 + Math.sin(k * 1.05) * 30)}" stroke="${color}" stroke-width="3"/>`).join('')}`;
  if (o.fire) g += `<circle cx="134" cy="-68" r="20" fill="${PAL.flameHi}"/><circle cx="150" cy="-72" r="40" fill="${PAL.flame}" opacity=".5" filter="url(#blur6)"/>`;
  return g + '</g>';
}
function maxim(x, y, s, color = PAL.ink) {
  return `<g transform="translate(${x},${y}) scale(${s})"><path d="M0 -40L-40 0M0 -40L40 0M0 -40L0 0" stroke="${color}" stroke-width="6"/><rect x="-30" y="-62" width="90" height="22" rx="8" fill="${color}"/><rect x="58" y="-56" width="60" height="7" fill="${color}"/><rect x="-46" y="-58" width="18" height="14" fill="${color}"/><path d="M-10 -40v18" stroke="${color}" stroke-width="6"/>${[0, 1, 2].map(k => `<circle cx="${130 + k * 10}" cy="-52" r="${4 + k * 2}" fill="${PAL.flameHi}" opacity="${.9 - k * .25}"/>`).join('')}</g>`;
}
function telescope(x, y, s, color = PAL.ink) {
  return `<g transform="translate(${x},${y}) scale(${s})"><path d="M0 -60L-40 0M0 -60L40 0M0 -60L6 0" stroke="${color}" stroke-width="5"/><g transform="rotate(-32 0 -60)"><rect x="-70" y="-74" width="170" height="26" rx="4" fill="${color}"/><rect x="96" y="-78" width="22" height="34" fill="${color}"/><rect x="-90" y="-68" width="22" height="14" fill="${color}"/></g></g>`;
}
function newspaper(x, y, s, rot = -8) {
  return `<g transform="translate(${x},${y}) rotate(${rot}) scale(${s})"><rect x="-120" y="-80" width="240" height="160" fill="#efe2c2" stroke="#3a2618" stroke-width="3"/><rect x="-104" y="-66" width="208" height="26" fill="#3a2618"/>${[0, 1, 2, 3, 4, 5].map(k => `<path d="M-104 ${-26 + k * 16}H${k % 2 ? 40 : 104}" stroke="#3a2618" stroke-width="4" opacity=".55"/>`).join('')}<rect x="50" y="-26" width="54" height="60" fill="#3a2618" opacity=".7"/></g>`;
}
function telegraphPoles(x0, x1, base, h, color) {
  let g = ''; const n = 4;
  for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, hh = h * (1 - k * .12); g += `<path d="M${x} ${base}V${base - hh}M${x - 14} ${base - hh + 8}H${x + 14}" stroke="${color}" stroke-width="${4 - k * .5}"/>`; }
  g += `<path d="M${x0} ${base - h + 6}Q${(x0 + x1) / 2} ${base - h * .7} ${x1} ${base - h * .52 + 6}" stroke="${color}" stroke-width="1.2" fill="none"/>`;
  return g;
}
function chaise(x, y, s, color = PAL.ink) {
  let g = `<g transform="translate(${x},${y}) scale(${s})">`;
  g += `<path d="M60 -70Q100 -80 140 -70L160 -96L168 -90L158 -66Q166 -60 160 -50L150 -50L146 0h-8l-2 -40h-56l-6 40h-8l0 -42Q56 -52 60 -70Z" fill="${color}"/>`;
  g += `<path d="M-80 -60Q-60 -90 0 -80L60 -66" stroke="${color}" stroke-width="5" fill="none"/><path d="M-90 -60H20V-40H-90Z" fill="${color}"/><circle cx="-40" cy="-30" r="30" fill="none" stroke="${color}" stroke-width="5"/>${[0, 1, 2, 3].map(k => `<path d="M-40 -30l${f(Math.cos(k * .8) * 30)} ${f(Math.sin(k * .8) * 30)}" stroke="${color}" stroke-width="2.5"/>`).join('')}`;
  g += woman(-60, -58, .45, color, { arm: 'whip' }) + man(-20, -58, .42, color, { hat: 'bowler' });
  return g + '</g>';
}

// ── 유물 ──
function coins(x, y, s, seed) { const r = rng(seed); let g = ''; for (let k = 0; k < 22; k++) { const cx = x + (r() - .5) * 220 * s, cy = y + (r() - .3) * 70 * s; g += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(14 * s)}" ry="${f(7 * s)}" fill="#d9a441" stroke="#6a4a12" stroke-width="1.5"/><ellipse cx="${f(cx - 3 * s)}" cy="${f(cy - 2 * s)}" rx="${f(5 * s)}" ry="${f(2 * s)}" fill="#fff0b0" opacity=".7"/>`; } return g; }
function cleaver(x, y, s, rot = -24) { return `<g transform="translate(${x},${y}) rotate(${rot}) scale(${s})"><path d="M-80 -50H70Q86 -50 86 -34V30Q86 46 70 46H-60Z" fill="#9aa0a0" stroke="#2a2a2a" stroke-width="4"/><path d="M-70 36H76" stroke="#e8f0f0" stroke-width="4" opacity=".8"/><circle cx="60" cy="-26" r="8" fill="#3a3a3a"/><rect x="-170" y="-30" width="96" height="34" rx="10" fill="#5a3a22" stroke="#2a1a10" stroke-width="3"/>${[0, 1].map(k => `<circle cx="${-150 + k * 50}" cy="-13" r="5" fill="#d9a441"/>`).join('')}</g>`; }
function pipette(x, y, s) { return `<g transform="translate(${x},${y}) rotate(18) scale(${s})"><rect x="-8" y="-200" width="16" height="230" rx="6" fill="#d8e8e0" fill-opacity=".35" stroke="#e8f4f0" stroke-width="2.5"/><ellipse cx="0" cy="-214" rx="26" ry="34" fill="#4a2a22" stroke="#2a1a10" stroke-width="3"/><rect x="-6" y="-40" width="12" height="66" fill="${PAL.blood}"/><path d="M0 44q-12 18 0 26q12 -8 0 -26Z" fill="${PAL.blood}"/></g>`; }
function heliograph(x, y, s, color = PAL.ink) { return `<g transform="translate(${x},${y}) scale(${s})"><path d="M0 -60L-40 0M0 -60L40 0" stroke="${color}" stroke-width="5"/><circle cx="0" cy="-90" r="34" fill="#e8f0f0" stroke="${color}" stroke-width="6"/><circle cx="-8" cy="-98" r="12" fill="#fff" opacity=".9"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(k => `<path d="M${f(Math.cos(k * .785) * 44)} ${f(-90 + Math.sin(k * .785) * 44)}L${f(Math.cos(k * .785) * 120)} ${f(-90 + Math.sin(k * .785) * 120)}" stroke="#fff6d0" stroke-width="3" opacity=".55"/>`).join('')}</g>`; }
function bars(x, y, s) { let g = `<g transform="translate(${x},${y}) scale(${s})">`; const rows = [[-100, 0], [0, 0], [100, 0], [-50, -36], [50, -36], [0, -72]]; for (const [bx, by] of rows) g += `<path d="M${bx - 46} ${by}L${bx - 36} ${by - 34}H${bx + 36}L${bx + 46} ${by}Z" fill="#c8ccd0" stroke="#3a3a3a" stroke-width="3"/><path d="M${bx - 30} ${by - 28}H${bx + 30}" stroke="#fff" stroke-width="3" opacity=".8"/>`; return g + '</g>'; }
function flag(x, y, s, color = PAL.ink) { return `<g transform="translate(${x},${y}) scale(${s})"><path d="M0 0V-220" stroke="${color}" stroke-width="5"/><path d="M2 -218Q50 -236 96 -214Q120 -204 150 -214L146 -150Q116 -140 92 -150Q50 -170 2 -156Z" fill="#f6efdc" stroke="#6a5a44" stroke-width="2"/></g>`; }
function microscope(x, y, s, color = PAL.ink) { return `<g transform="translate(${x},${y}) scale(${s})"><path d="M-60 0H60V-14H-60Z" fill="${color}"/><path d="M-10 -14Q-50 -60 -10 -110" stroke="${color}" stroke-width="12" fill="none"/><g transform="rotate(-20 20 -120)"><rect x="6" y="-190" width="28" height="110" rx="6" fill="${color}"/><rect x="0" y="-200" width="40" height="16" fill="${color}"/></g><rect x="-20" y="-64" width="80" height="8" fill="${color}"/></g>`; }
function microbes(cx, cy, r, seed) {
  const R = rng(seed); let g = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#d9e4c0" stroke="#3a2618" stroke-width="6"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#b8862c" stroke-width="2"/>`;
  for (let k = 0; k < 16; k++) { const a = R() * 6.28, d = R() * r * .8, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; g += k % 3 ? `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(6 + R() * 8)}" ry="${f(3 + R() * 4)}" transform="rotate(${f(R() * 180)} ${f(x)} ${f(y)})" fill="#6a8a3a" opacity=".8"/>` : `<path d="M${f(x)} ${f(y)}q8 -10 16 0q8 10 16 0" stroke="#4a6a2a" stroke-width="4" fill="none"/>`; }
  return g;
}
function redWeed(x0, x1, base, h, seed) { const r = rng(seed); let g = ''; for (let k = 0; k < 26; k++) { const x = x0 + r() * (x1 - x0), hh = h * (.3 + r() * .8); g += `<path d="M${f(x)} ${base}C${f(x + (r() - .5) * 60)} ${f(base - hh * .4)} ${f(x + (r() - .5) * 80)} ${f(base - hh * .8)} ${f(x + (r() - .5) * 40)} ${f(base - hh)}" stroke="${k % 3 ? PAL.weed : '#d24a2a'}" stroke-width="${f(3 + r() * 4)}" fill="none" stroke-linecap="round"/>`; if (r() < .5) g += `<circle cx="${f(x + (r() - .5) * 40)}" cy="${f(base - hh * r())}" r="${f(4 + r() * 6)}" fill="#c8301c"/>`; } return g; }
function tentacle(x, y, s, color = '#3a2e26') { return `<g transform="translate(${x},${y}) scale(${s})"><path d="M0 0C-80 30 -120 120 -60 180C-20 220 -60 260 -120 250" stroke="${color}" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M0 0C-80 30 -120 120 -60 180C-20 220 -60 260 -120 250" stroke="#9a8a6a" stroke-width="3" fill="none" stroke-dasharray="2 14" opacity=".7"/></g>`; }

// ═══════════ 카드 장면 ═══════════
// 창(그림 영역) 528 x 768. 아래 30%는 이름판이 덮으므로 주인공은 위쪽 65%에.
const W = 528, H = 768, GY = 520;
const DUSK = [[0, '#2a1410'], [.45, '#8a2a14'], [.75, '#e8742a'], [1, '#f7c06a']];
const BLOOD = [[0, '#1a0806'], [.5, '#6a120a'], [.85, '#c8401c'], [1, '#f08a3a']];
const NIGHT = [[0, '#0e1418'], [.6, '#1f3036'], [1, '#3c4a40']];
const DAWN = [[0, '#6a7a8a'], [.5, '#e8c49a'], [1, '#fbe4b0']];
const DAY = [[0, '#8a9aa0'], [.6, '#d8cfae'], [1, '#efe2c2']];
const SMOG = [[0, '#3a3430'], [.6, '#7a6a58'], [1, '#b8a888']];
const GREENSKY = [[0, '#1c2418'], [.6, '#4a5a3a'], [1, '#a8b080']];

function wrap(inner) { return fxDefs() + CYL_DEF + inner; }
const land = (c1 = '#3a2618', c2 = '#2a1a10', y = GY, seed = 3) => hills(W, y - 40, 40, c1, seed) + ground(W, y, c2);

const SCENES = {
  // ♠ 화성인
  S1() { const t = tripod(300, 560, 1.25); return sky(W, H, BLOOD, { glow: [360, 300, 260, '#ff8a3a'] }) + houses(-10, 540, 560, 70, '#3a1408', 1, { lit: '#f7a634', ruin: '#1a0806' }) + fire(100, 560, 90, 150, 2) + fire(470, 560, 70, 120, 3) + smoke(120, 330, 50, '#1a0c08', 4, 8, .7) + t.svg + beam(t.muzzle[0], t.muzzle[1], 40, 520) + ground(W, 560, '#1a0806'); },
  S13() { return sky(W, H, [[0, '#1a0806'], [.6, '#5a1a0c'], [1, '#a23a1c']], { glow: [264, 330, 240, '#ff7a3a'] }) + ground(W, 560, '#1a0c08') + pit(264, 540, 240, { glow: PAL.flame }) + martian(264, 300, 1.55) + smoke(80, 200, 40, '#2a0c06', 5) + smoke(450, 220, 40, '#2a0c06', 6); },
  S12() { return sky(W, H, DUSK, { glow: [264, 380, 200, '#ffb15a'] }) + pit(264, 500, 220, { glow: PAL.flame }) + handlingMachine(264, 420, 1.3) + smoke(264, 300, 30, '#4a6a3a', 7, 6, .5) + ground(W, 520, '#2a1a10'); },
  S11() { return sky(W, H, DUSK, { glow: [400, 200, 160, '#ffd08a'] }) + flyingMachine(270, 220, 1.1) + land('#4a2a18', '#2a1a10') + pit(264, 520, 180, { glow: PAL.ember }) + martian(264, 470, .55) + pines(0, 160, 500, 90, '#2a1a10', 3) + pines(380, 540, 500, 90, '#2a1a10', 4); },
  S10() { return sky(W, H, [[0, '#120806'], [.55, '#3a140a'], [1, '#8a3a1c']]) + pit(264, 450, 260, { glow: PAL.flameHi }) + cylinder(264, 420, .9, { rot: -8 }) + handlingMachine(120, 400, .55) + handlingMachine(420, 410, .5) + smoke(264, 260, 50, '#3a1a0c', 8, 8, .6) + ground(W, 470, '#1a0c08'); },
  S9() { const t = tripod(264, 560, 1.3, PAL.ink, { cage: true }); return sky(W, H, SMOG, { glow: [264, 200, 200, '#e8a86a'] }) + houses(-10, 540, 560, 60, '#2a2018', 5, { ruin: '#1a1410' }) + t.svg + crowd(20, 200, 560, .5, '#1a1410', 8, { arm: 'raise' }) + ground(W, 560, '#1a1410'); },
  S8() { const t = tripod(200, 580, 1.15); return sky(W, H, BLOOD, { glow: [480, 470, 180, '#ffb15a'] }) + land('#3a1408', '#1a0806', 560) + t.svg + beam(t.muzzle[0], t.muzzle[1], 500, 500) + fire(470, 560, 110, 200, 9) + crowd(330, 440, 562, .45, '#1a0806', 10) ; },
  S7() { return sky(W, H, SMOG, { glow: [264, 120, 120, '#c8a070'] }) + houses(-10, 540, 380, 50, '#3a3028', 13) + tripod(380, 430, .75, '#141010').svg + river(W, 470, 120, '#4a4038', '#2a241e') + bridge(-10, 540, 440, 60, '#2a2018', 5) + `<rect x="360" y="170" width="190" height="16" fill="#0e0a08" opacity=".8"/>` + smoke(200, 330, 90, '#0e0a08', 11, 12, .9) + smoke(120, 380, 70, '#0e0a08', 12, 8, .9) + ground(W, 590, '#1a1410'); },
  S6() { return sky(W, H, [[0, '#3a1410'], [.6, '#a2391c'], [1, '#e8a86a']]) + tripod(400, 500, .7, '#2a0c06').svg + houses(-10, 540, 500, 90, '#3a2418', 14, { ruin: '#2a140a' }) + river(W, 500, 100, '#8a2a1c', '#4a120a') + redWeed(-10, 540, 520, 300, 15) + ground(W, 600, '#3a1008'); },
  S5() { return sky(W, H, GREENSKY, { glow: [264, 380, 200, '#c8e08a'] }) + pit(264, 500, 240, { glow: '#8adf6a' }) + excavator(264, 450, 1) + martian(264, 360, .55) + smoke(150, 380, 30, '#9ad07a', 16, 6, .55) + smoke(380, 370, 30, '#9ad07a', 17, 6, .55) + ground(W, 520, '#1c2414'); },
  S4() { return `<rect width="${W}" height="${H}" fill="#1a120c"/><rect x="40" y="60" width="450" height="460" fill="#2a1e14"/>` + hatch(W, H, .12) + `<path d="M300 140Q360 120 380 180Q400 240 340 250Q290 260 280 200Q270 160 300 140Z" fill="#f0c890"/><path d="M300 140Q360 120 380 180Q400 240 340 250Q290 260 280 200Q270 160 300 140Z" fill="#ffe0a0" opacity=".5" filter="url(#blur6)"/>` + martian(340, 190, .45) + tentacle(330, 220, 1.1) + man(120, 500, .9, '#0e0a08', { hat: 'clergy', arm: 'pray', coat: 'cassock' }) + man(190, 500, .95, '#0e0a08', { hat: 'none', flip: true }) + ground(W, 500, '#0e0a08'); },
  S3() { return sky(W, H, NIGHT, { stars: 3 }) + land('#2a2a1e', '#1a1a12') + pit(264, 470, 230, { glow: PAL.flame }) + cylinder(230, 430, 1.05, { rot: 0, thread: true }) + martian(380, 380, .7) + crowd(10, 150, 520, .5, '#0e0e0a', 18) + crowd(420, 520, 520, .5, '#0e0e0a', 19); },
  S2() { return sky(W, H, NIGHT, { stars: 4 }) + `<path d="M520 40L250 330" stroke="${PAL.flame}" stroke-width="30" opacity=".35" filter="url(#blur12)"/><path d="M520 40L260 320" stroke="#fff0c4" stroke-width="5" opacity=".9"/>` + cylinder(250, 340, .55, { rot: -48 }) + `<circle cx="240" cy="350" r="70" fill="${PAL.flame}" opacity=".45" filter="url(#blur12)"/>` + land('#28301e', '#181e12') + martian(140, 490, .45) + pines(0, 540, 520, 80, '#10140c', 20); },
  // ♥ 장소 · 동행
  H1() { return sky(W, H, DAWN, { sun: [400, 300, 50] }) + hills(W, 420, 30, '#8a8a62', 21) + houses(-10, 540, 430, 40, '#6a6a58', 22) + hills(W, 500, 60, '#5a6a3a', 23) + fallenTripod(260, 470, .8, '#2a2418') + crowd(40, 200, 530, .45, '#2a2418', 24, { arm: 'raise' }) + bird(120, 160, 1.4, '#3a2a1a') + bird(170, 130, 1, '#3a2a1a') + bird(330, 150, 1.2, '#3a2a1a') + ground(W, 540, '#3a4a2a'); },
  H13() { return sky(W, H, DUSK, { glow: [380, 360, 180] }) + houses(-10, 540, 500, 70, '#3a1a0c', 25, { lit: '#f7a634' }) + fire(420, 500, 60, 100, 26) + tripod(430, 500, .45, '#2a0c06').svg + man(200, 600, 2.4, PAL.ink, { hat: 'bowler', arm: 'paper', coat: 'long' }) + ground(W, 600, '#1a0c06'); },
  H12() { return sky(W, H, [[0, '#2a2a3a'], [.6, '#6a5a6a'], [1, '#d8b89a']], { moon: [400, 140, 36] }) + `<rect x="320" y="200" width="200" height="420" fill="#3a2a22"/><rect x="350" y="300" width="90" height="320" fill="#f0c070"/><rect x="350" y="300" width="90" height="320" fill="#ffe0a0" opacity=".4" filter="url(#blur6)"/>` + woman(300, 610, 2.3, PAL.ink, { arm: 'lamp' }) + roundTrees(-20, 200, 600, 160, '#1a1812', 27) + ground(W, 610, '#1a1410'); },
  H11() { return `<rect width="${W}" height="${H}" fill="#14100c"/>` + `<path d="M80 80L300 60L320 200L60 220Z" fill="#c8a070"/><path d="M80 80L300 60L320 200L60 220Z" fill="#ffe0a0" opacity=".5" filter="url(#blur12)"/>` + `<path d="M0 0H${W}V60L300 60L80 80L60 220L320 200L330 60H${W}V${H}H0Z" fill="#2a2018"/>` + hatch(W, H, .1) + `<g filter="url(#blur6)" opacity=".5"><path d="M190 140L120 600H420L280 160Z" fill="#e8c890"/></g>` + man(260, 600, 2.2, '#0e0a08', { hat: 'clergy', coat: 'cassock', arm: 'pray' }) + ground(W, 600, '#0e0a08'); },
  H10() { return sky(W, H, SMOG) + `<path d="M40 520V200L120 140L160 220L220 120L260 260L330 180V520Z" fill="#3a2e24"/><path d="M360 520V260L420 220L470 300L500 520Z" fill="#2e241c"/>` + `<rect x="80" y="260" width="40" height="60" fill="#0e0a08"/><rect x="180" y="300" width="50" height="70" fill="#0e0a08"/>` + smoke(240, 220, 60, '#2a2420', 28, 9, .6) + redWeed(0, 540, 540, 120, 29) + ground(W, 520, '#2a201a'); },
  H9() { return sky(W, H, DAY, { sun: [420, 160, 34] }) + hills(W, 430, 40, '#9aa07a', 30) + houses(0, 300, 500, 80, '#5a4a38', 31) + spire(380, 500, 220, '#4a3a2a') + roundTrees(260, 540, 510, 120, '#3a4a2a', 32) + ground(W, 500, '#5a5a3a'); },
  H8() { return sky(W, H, [[0, '#4a4440'], [.5, '#c8b890'], [1, '#efe2c2']]) + river(W, 470, 120, '#8a9a9a', '#4a5a5a') + houses(-10, 300, 470, 70, '#4a3a2a', 33, { lit: '#f0c070' }) + roundTrees(300, 540, 470, 140, '#2a3a24', 34) + smoke(420, 220, 70, '#0e0a08', 35, 9, .85) + ground(W, 590, '#2a2a1a'); },
  H7() { const t = tripod(330, 520, .9, PAL.ink, { cls: '' }); return sky(W, H, DUSK, { glow: [300, 380, 180] }) + river(W, 470, 130, '#a8783a', '#3a2a1a') + `<g transform="rotate(16 330 400)">${t.svg}</g>` + `<circle cx="330" cy="480" r="80" fill="#efe2c2" opacity=".5" filter="url(#blur12)"/>` + houses(-10, 200, 470, 60, '#2a1a10', 36) + roundTrees(400, 540, 470, 110, '#2a1a10', 37) + fieldGun(110, 600, .7, PAL.ink, { fire: true }) + ground(W, 600, '#1a1008'); },
  H6() { return sky(W, H, DAY) + houses(-10, 540, 470, 100, '#5a4232', 38, { lit: '#f0c070' }) + `<rect x="0" y="470" width="${W}" height="16" fill="#3a2a1e"/><path d="M0 520H${W}M0 540H${W}" stroke="#2a1a10" stroke-width="4"/>` + crowd(30, 500, 520, .5, '#2a1a10', 39) + ground(W, 545, '#4a3a28'); },
  H5() { return sky(W, H, [[0, '#3a2a20'], [.5, '#c8784a'], [1, '#f0c890']], { glow: [460, 440, 140, '#ffb15a'] }) + land('#6a5a3a', '#4a3a24', 480, 40) + `<path d="M180 ${H}Q260 560 300 480L330 480Q320 560 360 ${H}Z" fill="#c8a878"/>` + telegraphPoles(60, 300, 480, 200, '#2a1a10') + pines(380, 540, 480, 110, '#2a1a10', 41) + fire(470, 480, 70, 110, 42) + man(300, 640, 1.2, PAL.ink, { hat: 'bowler', flip: true }); },
  H4() { return sky(W, H, DAY) + land('#c8a870', '#a88a58', 500, 43) + pit(264, 470, 200) + cylinder(264, 440, .75, { glow: false }) + crowd(20, 520, 520, .6, '#3a2a1a', 44); },
  H3() { return sky(W, H, [[0, '#2a3038'], [.6, '#8a8070'], [1, '#d8c8a0']]) + land('#5a5a3a', '#3a3a24', 500, 45) + pines(0, 540, 500, 160, '#1a1a10', 46) + `<path d="M180 470Q264 400 350 470" fill="#8adf6a" opacity=".3" filter="url(#blur6)"/>` + smoke(264, 360, 30, '#a8e08a', 47, 5, .55) + pit(264, 500, 120, { glow: '#8adf6a' }) + crowd(330, 520, 540, .5, '#1a1a10', 48); },
  H2() { return sky(W, H, NIGHT, { stars: 49, mars: [400, 120, 9] }) + land('#2a3024', '#1a1e14', 520, 50) + observatory(240, 520, 1.6, '#12160e') + pines(380, 540, 520, 120, '#0e120a', 51) + pines(0, 120, 520, 100, '#0e120a', 52); },
  // ♦ 인류
  D1() { return sky(W, H, [[0, '#2a1a14'], [.5, '#8a3a1c'], [1, '#f0a050']], { glow: [264, 420, 200] }) + river(W, 430, 340, '#6a4a30', '#2a1a10') + tripod(110, 470, .7).svg + tripod(430, 470, .6).svg + ironclad(264, 470, 1.1, PAL.ink) + `<path d="M130 470Q200 400 230 470" fill="#fff" opacity=".4" filter="url(#blur6)"/>` + fire(400, 450, 60, 90, 53) + `<g filter="url(#blur3)">${[0, 1, 2].map(k => `<path d="M${120 + k * 30} 470q10 -40 30 0" stroke="#efe2c2" stroke-width="5" fill="none" opacity=".6"/>`).join('')}</g>`; },
  D13() { return sky(W, H, SMOG, { glow: [264, 300, 220, '#e8a86a'] }) + land('#5a4a30', '#3a2a1a', 520, 54) + fieldGun(80, 520, .5) + fieldGun(420, 520, .5, PAL.ink, { flip: true }) + man(264, 640, 2.4, PAL.ink, { hat: 'helmet', arm: 'glass', coat: 'long' }); },
  D12() { return sky(W, H, DUSK) + `<path d="M0 520Q264 470 ${W} 520V${H}H0Z" fill="#3a2a1a"/>` + chaise(390, 560, .9) + man(180, 640, 2.2, PAL.ink, { hat: 'cap', arm: 'gun' }) + man(470, 540, .9, '#1a0c06', { hat: 'bowler', flip: true, arm: 'raise' }); },
  D11() { return sky(W, H, [[0, '#2a2420'], [.6, '#6a5040'], [1, '#c8a070']]) + houses(-10, 540, 520, 120, '#2a2018', 55, { ruin: '#1a1410' }) + redWeed(0, 540, 560, 80, 56) + man(270, 650, 2.4, PAL.ink, { hat: 'cap', arm: 'rifle' }) + ground(W, 640, '#1a1410'); },
  D10() { return sky(W, H, DUSK, { glow: [100, 320, 150] }) + land('#4a3020', '#2a1a10', 500, 57) + `<path d="M0 500H${W}" stroke="#1a0c06" stroke-width="6"/>` + train(60, 500, .82) + fire(470, 490, 60, 100, 58); },
  D9() { return sky(W, H, DAY, { sun: [100, 160, 30] }) + river(W, 430, 340, '#8aa0a0', '#4a6060') + paddleSteamer(270, 470, 1.15) + ironclad(470, 400, .35, '#4a5050', { flip: true }); },
  D8() { return sky(W, H, [[0, '#4a5058'], [.6, '#a8a8a0'], [1, '#d8d0b8']]) + river(W, 420, 350, '#5a6a70', '#2a3438') + ironclad(160, 440, .75, PAL.ink) + ironclad(400, 470, .95, PAL.ink, { flip: true }) + `<circle cx="80" cy="380" r="22" fill="${PAL.flameHi}"/><circle cx="80" cy="380" r="50" fill="${PAL.flame}" opacity=".4" filter="url(#blur6)"/>`; },
  D7() { return sky(W, H, BLOOD) + land('#3a1a0c', '#1a0c06', 520, 59) + tripod(380, 520, .8).svg + `<circle cx="372" cy="250" r="60" fill="${PAL.flameHi}" filter="url(#blur3)"/><circle cx="372" cy="250" r="110" fill="${PAL.flame}" opacity=".5" filter="url(#blur12)"/>` + `<g transform="translate(120 580)">${[0, 1, 2, 3].map(k => `<g transform="translate(${k * 46} 0)"><rect x="-14" y="-90" width="28" height="90" fill="#8a6a3a" stroke="${PAL.ink}" stroke-width="3"/><path d="M-14 -90Q0 -130 14 -90Z" fill="#6a4a22" stroke="${PAL.ink}" stroke-width="3"/><rect x="-14" y="-24" width="28" height="8" fill="#d9a441"/></g>`).join('')}</g>`; },
  D6() { return sky(W, H, SMOG, { glow: [420, 300, 140, '#e8a86a'] }) + land('#5a4a30', '#3a2a1a', 520, 60) + `<path d="M0 560Q264 520 ${W} 560V600H0Z" fill="#6a5034"/>` + maxim(220, 580, 1.7) + man(110, 600, 1.1, PAL.ink, { hat: 'helmet', arm: 'rifle' }) + tripod(470, 500, .5, '#3a2a1a').svg; },
  D5() { return sky(W, H, [[0, '#4a4038'], [.6, '#a08060'], [1, '#e0c898']]) + land('#6a5a3a', '#4a3a24', 520, 61) + fieldGun(220, 590, 1.6, PAL.ink, { fire: true }) + man(80, 590, 1, PAL.ink, { hat: 'helmet' }) + smoke(460, 300, 50, '#8a7a60', 62, 8, .6); },
  D4() { return sky(W, H, DAY) + telegraphPoles(0, 540, 360, 200, '#3a2a1a') + newspaper(264, 280, 1.4) + `<text x="264" y="234" text-anchor="middle" font-family="Georgia,serif" font-size="22" font-weight="bold" fill="#efe2c2" transform="rotate(-8 264 280)">MARTIANS!</text>` + crowd(20, 520, 600, .6, '#3a2a1a', 63) + ground(W, 600, '#5a4a38'); },
  D3() { return sky(W, H, DUSK) + `<path d="M0 520Q264 490 ${W} 520V${H}H0Z" fill="#4a3020"/><path d="M0 560Q300 520 ${W} 540" stroke="#c8a070" stroke-width="40" fill="none" opacity=".5"/>` + chaise(300, 580, 1.4) + roundTrees(-20, 160, 520, 120, '#2a1a10', 64); },
  D2() { return sky(W, H, NIGHT, { stars: 65, mars: [430, 110, 12] }) + telescope(220, 560, 2.2, '#0e1210') + `<path d="M${430} 110L300 300" stroke="#e8c89a" stroke-width="2" opacity=".25"/>` + ground(W, 560, '#0e1210'); },
  // ♣ 유물
  C1() { return sky(W, H, DAWN, { sun: [430, 400, 40] }) + hills(W, 520, 40, '#6a7050', 66) + fallenTripod(400, 530, .5, '#3a3020') + microscope(130, 560, 1.3, PAL.ink) + microbes(300, 260, 150, 67); },
  C13() { return sky(W, H, NIGHT, { stars: 68, mars: [420, 120, 14] }) + `<path d="M0 0H${W}V${H}H0Z M120 60A200 200 0 0 1 520 60V700H120Z" fill="#14100c" fill-rule="evenodd"/>` + telescope(330, 600, 1.8, '#0a0806') + man(180, 610, 2, '#0a0806', { hat: 'none', arm: 'point', flip: false }) + ground(W, 610, '#0a0806'); },
  C12() { return sky(W, H, DUSK) + `<path d="M0 540Q264 500 ${W} 540V${H}H0Z" fill="#3a2418"/>` + chaise(150, 590, .8) + woman(380, 640, 2.2, PAL.ink, { arm: 'gun' }) + crowd(0, 540, 550, .35, '#2a1408', 69); },
  C11() { return sky(W, H, [[0, '#4a4040'], [.6, '#b8a080'], [1, '#e8d0a0']]) + `<rect x="260" y="250" width="280" height="300" fill="#3a2a20"/><path d="M250 250L400 170L550 250Z" fill="#2a1e16"/><rect x="300" y="320" width="50" height="80" fill="#f0c070"/><rect x="420" y="320" width="50" height="80" fill="#f0c070"/>` + telegraphPoles(0, 250, 520, 220, '#2a1a10') + man(160, 640, 2.1, PAL.ink, { hat: 'top', arm: 'paper', flip: true }) + ground(W, 640, '#3a2a1e'); },
  C10() { return `<rect width="${W}" height="${H}" fill="#1e1610"/>` + hatch(W, H, .12) + `<circle cx="264" cy="260" r="220" fill="#f0c890" opacity=".18" filter="url(#blur12)"/>` + `<rect x="0" y="420" width="${W}" height="${H}" fill="#3a2618"/>` + cleaver(280, 300, 1.3) + `<path d="M120 440l60 60" stroke="#5a3a22" stroke-width="8"/>`; },
  C9() { return `<rect width="${W}" height="${H}" fill="#2a2018"/>` + hatch(W, H, .1) + `<path d="M0 380H${W}V${H}H0Z" fill="#4a3828"/>` + coins(264, 420, 1.3, 70) + man(380, 380, 1.4, '#0e0a08', { hat: 'bowler', arm: 'down', flip: true }) + houses(-10, 220, 380, 90, '#1a140e', 71); },
  C8() { return sky(W, H, [[0, '#1a1814'], [.6, '#3a3630'], [1, '#6a6458']]) + houses(-10, 540, 500, 120, '#14120e', 72) + `<path d="M0 500H${W}V${H}H0Z" fill="#1a1814"/>` + smoke(264, 420, 70, '#0a0806', 73, 12, .9) + `<g filter="url(#blur3)">${Array.from({ length: 40 }, (_, k) => `<circle cx="${(k * 53) % W}" cy="${380 + (k * 37) % 180}" r="${2 + k % 4}" fill="#0a0806"/>`).join('')}</g>` + `<path d="M140 560h30l6 -8h-40Z" fill="#0a0806"/><ellipse cx="300" cy="560" rx="18" ry="6" fill="#0a0806"/>`; },
  C7() { return sky(W, H, SMOG, { glow: [264, 260, 200, '#d8b080'] }) + land('#5a4a34', '#3a2e20', 520, 74) + fallenTripod(280, 480, 1.1, '#2a2018') + dog(140, 540, 1.4, '#14100c') + dog(400, 545, 1.2, '#14100c') + bird(200, 200, 1.6, '#1a1410') + bird(260, 170, 1.3, '#1a1410') + bird(330, 220, 1.4, '#1a1410'); },
  C6() { return `<rect width="${W}" height="${H}" fill="#2a1e18"/>` + hatch(W, H, .1) + `<circle cx="264" cy="300" r="200" fill="#e8c890" opacity=".15" filter="url(#blur12)"/>` + pipette(264, 330, 1.2) + `<path d="M0 520H${W}V${H}H0Z" fill="#3a2618"/><ellipse cx="300" cy="530" rx="60" ry="10" fill="${PAL.blood}" opacity=".7"/>`; },
  C5() { return sky(W, H, DAY, { sun: [430, 140, 30] }) + land('#7a7a50', '#5a5a38', 520, 75) + heliograph(260, 540, 1.6) + man(380, 540, 1, PAL.ink, { hat: 'helmet', arm: 'glass' }) + pines(0, 150, 520, 100, '#3a3a24', 76); },
  C4() { return sky(W, H, [[0, '#2a2a2a'], [.6, '#6a6a68'], [1, '#c8c8c0']], { glow: [264, 300, 200, '#ffffff'] }) + pit(264, 520, 230) + bars(264, 470, 1.1) + ground(W, 540, '#2a2a24'); },
  C3() { return sky(W, H, GREENSKY) + land('#3a4a2a', '#24301a', 520, 77) + pit(264, 520, 160, { glow: '#8adf6a' }) + smoke(200, 400, 34, '#a8f08a', 78, 4, .7) + smoke(264, 300, 38, '#a8f08a', 79, 4, .7) + smoke(330, 200, 42, '#a8f08a', 80, 4, .7) + pines(0, 140, 520, 120, '#141a0e', 81) + pines(400, 540, 520, 120, '#141a0e', 82); },
  C2() { return sky(W, H, [[0, '#5a6068'], [.6, '#c8b898'], [1, '#e8d8b0']]) + land('#7a6a48', '#5a4a30', 520, 83) + flag(240, 600, 1.6) + crowd(300, 480, 600, 1, '#2a2018', 84) + pit(470, 520, 70, { glow: PAL.flame }); },
};

// ═══════════ 아르누보 틀 ═══════════
const FRAME_TINT = { S: ['#8a2a14', '#d9583a'], H: ['#8a3a4a', '#d98a8a'], D: ['#8a6a1c', '#e2b450'], C: ['#3a5a2a', '#8ab070'] };
function lily(x, y, s, c, rot = 0) {
  return `<g transform="translate(${x},${y}) rotate(${rot}) scale(${s})"><path d="M0 0C-14 -20 -16 -44 0 -60C16 -44 14 -20 0 0Z" fill="#f3e6c4" stroke="${c}" stroke-width="2.5"/><path d="M0 0C-24 -10 -42 -28 -44 -46C-24 -40 -10 -24 0 0Z M0 0C24 -10 42 -28 44 -46C24 -40 10 -24 0 0Z" fill="#efe0b8" stroke="${c}" stroke-width="2.5"/><path d="M0 -4V-36" stroke="${c}" stroke-width="1.5"/><circle cx="0" cy="-40" r="3" fill="${c}"/></g>`;
}
function frame(suit, inner, CW = 600, CH = 840) {
  const [c, hi] = FRAME_TINT[suit];
  const ix = 36, iy = 36, iw = CW - 72, ih = CH - 72;
  const arch = `M${ix} ${iy + 120}Q${ix} ${iy} ${CW / 2} ${iy}Q${ix + iw} ${iy} ${ix + iw} ${iy + 120}V${iy + ih}H${ix}Z`;
  const vine = (x, dir) => `<path d="M${x} ${CH - 60}C${x + dir * 26} ${CH - 200} ${x - dir * 18} ${CH - 330} ${x + dir * 14} ${CH - 470}C${x + dir * 34} ${CH - 600} ${x - dir * 10} ${CH - 680} ${x + dir * 22} ${150}" stroke="${PAL.gold}" stroke-width="4" fill="none"/><path d="M${x} ${CH - 60}C${x + dir * 26} ${CH - 200} ${x - dir * 18} ${CH - 330} ${x + dir * 14} ${CH - 470}C${x + dir * 34} ${CH - 600} ${x - dir * 10} ${CH - 680} ${x + dir * 22} ${150}" stroke="#5a3c12" stroke-width="1.2" fill="none" transform="translate(${dir * 3},0)"/>` +
    [CH - 220, CH - 420, CH - 600].map((y, k) => `<path d="M${x + dir * 6} ${y}q${dir * 22} -14 ${dir * 30} -36q${-dir * 22} 4 ${-dir * 30} 36Z" fill="${hi}" opacity=".8" stroke="#5a3c12" stroke-width="1"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CW} ${CH}" width="${CW}" height="${CH}">
  <defs>
    <linearGradient id="fr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1e5c8"/><stop offset=".5" stop-color="#e2d2a8"/><stop offset="1" stop-color="#cdb98a"/></linearGradient>
    <clipPath id="win"><path d="${arch}"/></clipPath>
    <filter id="paper"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .2  0 0 0 0 .1  0 0 0 .16 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .34 0"/></filter>
    <filter id="ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="5" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="6"/></filter>
    <pattern id="xh" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 3.5H7" stroke="#1d130d" stroke-width=".8"/></pattern>
    <radialGradient id="vig" cx=".5" cy=".42" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
  </defs>
  <rect width="${CW}" height="${CH}" rx="22" fill="url(#fr)"/>
  <rect width="${CW}" height="${CH}" rx="22" fill="#000" filter="url(#paper)"/>
  <g clip-path="url(#win)"><g transform="translate(${ix},${iy})" filter="url(#ink)">${inner}</g><rect width="${CW}" height="${CH}" fill="url(#xh)" opacity=".09"/><rect width="${CW}" height="${CH}" filter="url(#grain)"/><rect width="${CW}" height="${CH}" fill="#c8a060" opacity=".08" style="mix-blend-mode:multiply"/><rect x="${ix}" y="${iy}" width="${iw}" height="${ih}" fill="url(#vig)"/></g>
  <path d="${arch}" fill="none" stroke="#3a2610" stroke-width="7"/><path d="${arch}" fill="none" stroke="${PAL.gold2}" stroke-width="3"/>
  <path d="${arch}" fill="none" stroke="${c}" stroke-width="1.5" transform="translate(${CW / 2} ${CH / 2}) scale(1.035) translate(${-CW / 2} ${-CH / 2})"/>
  <rect x="10" y="10" width="${CW - 20}" height="${CH - 20}" rx="16" fill="none" stroke="${PAL.gold}" stroke-width="3"/><rect x="16" y="16" width="${CW - 32}" height="${CH - 32}" rx="12" fill="none" stroke="#5a3c12" stroke-width="1"/>
  ${vine(22, 1)}${vine(CW - 22, -1)}
  ${lily(36, 70, .7, c, -30)}${lily(CW - 36, 70, .7, c, 30)}${lily(40, CH - 30, .8, c, 10)}${lily(CW - 40, CH - 30, .8, c, -10)}
  <path d="M${CW / 2 - 60} 22Q${CW / 2} 6 ${CW / 2 + 60} 22" stroke="${PAL.gold}" stroke-width="3" fill="none"/><circle cx="${CW / 2}" cy="16" r="6" fill="${hi}" stroke="#5a3c12" stroke-width="1.5"/>
  </svg>`;
}

export function cardSVG(id) {
  UID = 0;
  const sc = SCENES[id];
  return frame(id[0], wrap(sc ? sc() : ''));
}
export const SCENE_IDS = Object.keys(SCENES);

// 뒷면: 여정(화성인 붉은 문양) / 보급(황동 문양)
export function backSVG(kind) {
  UID = 0;
  const red = kind === 'journey';
  const c1 = red ? '#5a140c' : '#2a3a2a', c2 = red ? '#2a0806' : '#16201a', g = PAL.gold;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 840" width="600" height="840"><defs><radialGradient id="bg" cx=".5" cy=".5" r=".7"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>
  <pattern id="pt" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M30 4C40 18 40 42 30 56C20 42 20 18 30 4Z" fill="none" stroke="${g}" stroke-width="1" opacity=".35"/><circle cx="0" cy="0" r="3" fill="${g}" opacity=".35"/><circle cx="60" cy="60" r="3" fill="${g}" opacity=".35"/></pattern>${fxDefs()}</defs>
  <rect width="600" height="840" rx="22" fill="url(#bg)"/><rect width="600" height="840" rx="22" fill="url(#pt)"/>
  <rect x="14" y="14" width="572" height="812" rx="16" fill="none" stroke="${g}" stroke-width="4"/><rect x="26" y="26" width="548" height="788" rx="10" fill="none" stroke="${g}" stroke-width="1.5"/>
  <circle cx="300" cy="420" r="170" fill="${c2}" stroke="${g}" stroke-width="4"/><circle cx="300" cy="420" r="150" fill="none" stroke="${g}" stroke-width="1.5"/>`;
  if (red) s += `<g transform="translate(0,0)">${tripod(300, 540, .62, g, { eye: '#ff6a3a', rim: g }).svg}</g><circle cx="300" cy="300" r="10" fill="#d2442a"/>`;
  else s += `<g transform="translate(300 420)"><path d="M-80 40H80M-60 40V-10H60V40" stroke="${g}" stroke-width="5" fill="none"/><path d="M-70 -10L0 -70L70 -10" stroke="${g}" stroke-width="5" fill="none"/>${[-36, 0, 36].map(x => `<rect x="${x - 12}" y="4" width="24" height="30" fill="none" stroke="${g}" stroke-width="3"/>`).join('')}</g>`;
  s += `${lily(70, 110, 1, g, -30)}${lily(530, 110, 1, g, 30)}${lily(70, 760, 1, g, -150)}${lily(530, 760, 1, g, 150)}
  <text x="300" y="690" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="30" fill="${g}">${red ? 'The Journey' : 'The Stockpile'}</text></svg>`;
  return s;
}

// ═══════════ 타이틀 화면 (움직이는 장면) ═══════════
export function titleSVG() {
  UID = 0;
  const TW = 1600, TH = 900, gy = 760;
  const t1 = tripod(1180, gy - 40, 1.35, '#1a0604', { cls: 'tp t1', lw: 2.6 }), t2 = tripod(420, gy - 70, .85, '#2a0a06', { cls: 'tp t2', lw: 3 }), t3 = tripod(1460, gy - 90, .6, '#3a1208', { cls: 'tp t3', lw: 3.4 });
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TW} ${TH}" preserveAspectRatio="xMidYMid slice">${fxDefs()}${CYL_DEF}`;
  s += sky(TW, TH, [[0, '#120604'], [.35, '#4a0e06'], [.62, '#b8381a'], [.8, '#f08a3a'], [1, '#f7c06a']], { glow: [900, 600, 520, '#ff9a4a'], stars: 90, hatchH: .7, hatchOp: .12 });
  // 떨어지는 원통
  s += `<g class="meteor"><path d="M1560 30L1000 300" stroke="${PAL.flame}" stroke-width="40" opacity=".3" filter="url(#blur12)"/><path d="M1560 30L1010 296" stroke="#fff0c4" stroke-width="5" opacity=".85"/>${cylinder(1000, 300, .35, { rot: -26 })}</g>`;
  s += `<circle cx="300" cy="150" r="14" fill="${PAL.mars}"/><circle cx="300" cy="150" r="40" fill="${PAL.mars}" opacity=".2"/>`;
  // 런던 원경: 세인트폴 돔, 빅벤, 의사당
  const far = '#5a1a0c', mid = '#2e0a06';
  s += `<g fill="${far}"><path d="M560 640V560H600V520Q640 440 680 520V560H720V640Z"/><circle cx="640" cy="440" r="8"/><path d="M636 440V400H644V440Z"/>`;
  s += `<rect x="880" y="420" width="44" height="220"/><path d="M872 420L902 360L932 420Z"/><circle cx="902" cy="452" r="14" fill="#f7c06a" opacity=".8"/><rect x="930" y="520" width="260" height="120"/>${[0, 1, 2, 3, 4, 5].map(k => `<path d="M${940 + k * 42} 520V496L${948 + k * 42} 484L${956 + k * 42} 496V520Z"/>`).join('')}</g>`;
  s += houses(-20, 1620, 660, 70, far, 91, { lit: '#f7a634' });
  s += smoke(640, 420, 60, '#1a0604', 92, 10, .6, 'drift d1') + smoke(1300, 380, 80, '#1a0604', 93, 12, .7, 'drift d2');
  s += t3.svg + t2.svg;
  s += houses(-20, 1620, 720, 110, mid, 94, { lit: '#f7a634', ruin: '#1a0604' });
  s += fire(260, 720, 160, 220, 95, { cls: 'flick f1' }) + fire(760, 720, 110, 160, 96, { cls: 'flick f2' }) + fire(1380, 720, 140, 200, 97, { cls: 'flick f3' });
  s += river(TW, 720, 60, '#a2391c', '#3a0e06');
  s += bridge(980, 1600, 740, 40, '#1a0604', 6);
  s += t1.svg + beam(t1.muzzle[0], t1.muzzle[1], 760, 690, 'ray r1') + beam(t2.muzzle[0], t2.muzzle[1], 240, 700, 'ray r2');
  s += ground(TW, 780, '#120402');
  s += crowd(40, 620, 830, .75, '#0a0302', 98, { arm: 'raise' }) + crowd(1260, 1600, 836, .7, '#0a0302', 99);
  s += `<rect width="${TW}" height="${TH}" fill="url(#tv)"/><defs><radialGradient id="tv" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></radialGradient></defs>`;
  return s + '</svg>';
}

// 유화 처리를 위해 장면과 틀을 따로 내보냅니다
export function sceneSVG(id) {
  UID = 0; const sc = SCENES[id];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 528 768" width="528" height="768">${wrap(sc ? sc() : '')}</svg>`;
}
export function frameSVG(suit) {
  const full = frame(suit, '');
  // 창 영역을 투명하게: 창 그림 그룹 제거 후 배경을 마스크로 뚫음
  return full
    .replace(/<g clip-path="url\(#win\)">[\s\S]*?(?=\n\s*<path d="M36 156)/, '')
    .replace('<rect width="600" height="840" rx="22" fill="url(#fr)"/>', '<mask id="hole"><rect width="600" height="840" fill="#fff"/><path d="M36 156Q36 36 300 36Q564 36 564 156V804H36Z" fill="#000"/></mask><rect width="600" height="840" rx="22" fill="url(#fr)" mask="url(#hole)"/>')
    .replace('<rect width="600" height="840" rx="22" fill="#000" filter="url(#paper)"/>', '<rect width="600" height="840" rx="22" fill="#000" filter="url(#paper)" mask="url(#hole)"/>');
}
