// H-free stamp generator: gen6.mjs (handoffs/passport/stamp-generator-v3) templates `micro` and `microC`, extended to all 47 countries.
const FONT = 'Roboto Condensed',
  SLAB = 'Roboto Slab';
const RED = '#E1261C',
  PINK = '#E5197E',
  ORG = '#F2661B',
  PUR = '#7A2EA8',
  SKY = '#2A9FD8',
  BRN = '#8B5A2B',
  GRN = '#1E9E48',
  IKB = '#002FA7',
  TEAL = '#0F9A93',
  MUS = '#D49B12',
  MAG = '#B5179E',
  VBL = '#4B3FD1',
  OLV = '#6E7A1E';
const W = {
  I: 0.25,
  Ι: 0.25,
  І: 0.25,
  İ: 0.25,
  ' ': 0.22,
  '·': 0.24,
  '.': 0.23,
  ',': 0.23,
  "'": 0.18,
  Nº: 0.9,
  1: 0.5,
  M: 0.69,
  W: 0.76,
  Ш: 0.76,
  Ж: 0.74,
  Ю: 0.74,
  Φ: 0.68,
  Ω: 0.6,
};
const cw = (ch, fs, ls, f) =>
  (ch.charCodeAt(0) > 0x2e80
    ? 1.0
    : (W[ch.toUpperCase()] ?? (f === SLAB ? 0.63 : 0.535))) *
    fs +
  ls;
const tw = (s, fs, ls = 0, f = FONT) =>
  [...s].reduce((a, c) => a + cw(c, fs, ls, f), 0) - ls;
const capH = (fs) => 0.711 * fs;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const T = (
  x,
  y,
  s,
  fs,
  c,
  { w = 700, ls = 0, f = FONT, anchor = 'middle', len = null } = {},
) =>
  '<text x="' +
  x.toFixed(1) +
  '" y="' +
  y.toFixed(1) +
  '" text-anchor="' +
  anchor +
  '" font-family="' +
  f +
  '" font-weight="' +
  w +
  '" font-size="' +
  fs.toFixed(2) +
  '" letter-spacing="' +
  ls +
  '" fill="' +
  c +
  '">' +
  esc(s) +
  '</text>';
const arc = (
  cx,
  cy,
  r,
  s,
  fs,
  c,
  where,
  { w = 700, ls = 0.6, f = FONT } = {},
) => {
  const L = tw(s, fs, ls, f),
    span = L / r;
  let out = '';
  let a = where === 'top' ? -Math.PI / 2 - span / 2 : Math.PI / 2 + span / 2;
  for (const ch of s) {
    const d = cw(ch, fs, ls, f) / r;
    const m = where === 'top' ? a + d / 2 - ls / 2 / r : a - d / 2 + ls / 2 / r;
    const x = cx + r * Math.cos(m),
      y = cy + r * Math.sin(m);
    const rot =
      where === 'top' ? (m * 180) / Math.PI + 90 : (m * 180) / Math.PI - 90;
    if (ch !== ' ')
      out +=
        '<text x="0" y="0" text-anchor="middle" transform="translate(' +
        x.toFixed(2) +
        ' ' +
        y.toFixed(2) +
        ') rotate(' +
        rot.toFixed(2) +
        ')" font-family="' +
        f +
        '" font-weight="' +
        w +
        '" font-size="' +
        fs.toFixed(2) +
        '" fill="' +
        c +
        '">' +
        esc(ch) +
        '</text>';
    a += where === 'top' ? d : -d;
  }
  return out;
};
const earc = (
  cx,
  cy,
  a,
  b,
  s,
  fs,
  c,
  where,
  { w = 700, ls = 0.6, f = FONT } = {},
) => {
  const M = 1440,
    ts = [],
    L = [0];
  for (let i = 0; i <= M; i++) ts.push(-Math.PI + (2 * Math.PI * i) / M);
  for (let i = 1; i <= M; i++) {
    const t0 = ts[i - 1],
      t1 = ts[i];
    L.push(
      L[i - 1] +
        Math.hypot(
          a * (Math.cos(t1) - Math.cos(t0)),
          b * (Math.sin(t1) - Math.sin(t0)),
        ),
    );
  }
  const at = (len) => {
    let lo = 0,
      hi = M;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (L[m] < len) lo = m;
      else hi = m;
    }
    return ts[lo];
  };
  const Lt = tw(s, fs, ls, f);
  const t0 = where === 'top' ? -Math.PI / 2 : Math.PI / 2;
  const c0 = L[Math.round(((t0 + Math.PI) / (2 * Math.PI)) * M)];
  let pos = where === 'top' ? c0 - Lt / 2 : c0 + Lt / 2;
  let out = '';
  for (const ch of s) {
    const d = cw(ch, fs, ls, f);
    const mid = where === 'top' ? pos + (d - ls) / 2 : pos - (d - ls) / 2;
    const t = at(mid);
    const x = cx + a * Math.cos(t),
      y = cy + b * Math.sin(t);
    let ang = (Math.atan2(b * Math.cos(t), -a * Math.sin(t)) * 180) / Math.PI;
    if (where !== 'top') ang += 180;
    if (ch !== ' ')
      out +=
        '<text x="0" y="0" text-anchor="middle" transform="translate(' +
        x.toFixed(2) +
        ' ' +
        y.toFixed(2) +
        ') rotate(' +
        ang.toFixed(2) +
        ')" font-family="' +
        f +
        '" font-weight="' +
        w +
        '" font-size="' +
        fs.toFixed(2) +
        '" fill="' +
        c +
        '">' +
        esc(ch) +
        '</text>';
    pos += where === 'top' ? d : -d;
  }
  return out;
};
const star = (x, y, r, c) => {
  let p = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5,
      rr = i % 2 ? r * 0.42 : r;
    p +=
      (i ? 'L' : 'M') +
      (x + rr * Math.cos(a)).toFixed(2) +
      ',' +
      (y + rr * Math.sin(a)).toFixed(2);
  }
  return '<path d="' + p + 'Z" fill="' + c + '"/>';
};
const plane = (x, y, s, c) =>
  '<path transform="translate(' +
  x.toFixed(1) +
  ' ' +
  y.toFixed(1) +
  ') scale(' +
  s +
  ')" d="M-10,0 L-3,-1.4 L2,-7.5 L4.5,-7.5 L1.5,-1.4 L7,-1.2 L9,-4 L10.8,-4 L9.8,0 L10.8,4 L9,4 L7,1.2 L1.5,1.4 L4.5,7.5 L2,7.5 L-3,1.4 L-10,0Z" fill="' +
  c +
  '"/>';
const arrow = (x, y, s, c, sw) =>
  '<path transform="translate(' +
  x.toFixed(1) +
  ' ' +
  y.toFixed(1) +
  ') scale(' +
  s +
  ')" d="M-7,0 H6 M1,-5 L6,0 L1,5" fill="none" stroke="' +
  c +
  '" stroke-width="' +
  sw / s +
  '" stroke-linecap="square"/>';
const wear = (id, seed) =>
  '<filter id="' +
  id +
  '" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="' +
  seed +
  '" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  8 0 0 0 -2.15" result="m"/><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="1" seed="' +
  (seed + 9) +
  '" result="p"/><feColorMatrix in="p" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.5 0 0 0 0.3" result="q"/><feComposite in="m" in2="q" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="mm"/><feComposite in="SourceGraphic" in2="mm" operator="in" result="g"/><feGaussianBlur in="g" stdDeviation="0.3"/></filter>';
let N = 0;
// display scale: content-sized, capped by the cell
const wrap = (s, w, h, body, { solid = null } = {}) => {
  const id = s.iso + '_h' + ++N;
  const k = Math.min(s.k || 1.32, 252 / w, 204 / h);
  const W2 = Math.round(w * k),
    H2 = Math.round(h * k);
  const fx = s.fx || {};
  let defs = wear(id, N * 7 + 3) + (solid || '');
  let inner = body;
  if (fx.ghost)
    inner =
      '<g transform="translate(' +
      fx.ghost[0] +
      ' ' +
      fx.ghost[1] +
      ')" opacity="0.3">' +
      body +
      '</g>' +
      body;
  if (fx.pool) {
    defs +=
      '<filter id="' +
      id +
      'd"><feMorphology operator="dilate" radius="0.75"/></filter><radialGradient id="' +
      id +
      'g1" cx="' +
      fx.pool[0] +
      '" cy="' +
      fx.pool[1] +
      '" r="0.55"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient><mask id="' +
      id +
      'pm" maskUnits="userSpaceOnUse" x="0" y="0" width="' +
      w +
      '" height="' +
      h +
      '"><rect width="' +
      w +
      '" height="' +
      h +
      '" fill="url(#' +
      id +
      'g1)"/></mask>';
    inner +=
      '<g mask="url(#' +
      id +
      'pm)" opacity="0.9"><g filter="url(#' +
      id +
      'd)">' +
      body +
      '</g></g>';
  }
  let out = '<g filter="url(#' + id + ')">' + inner + '</g>';
  if (fx.rock) {
    defs +=
      '<linearGradient id="' +
      id +
      'rg" gradientTransform="rotate(' +
      fx.rock +
      ' 0.5 0.5)"><stop offset="0" stop-color="#fff"/><stop offset="0.55" stop-color="#fff"/><stop offset="1" stop-color="#555"/></linearGradient><mask id="' +
      id +
      'rm" maskUnits="userSpaceOnUse" x="-10" y="-10" width="' +
      (w + 20) +
      '" height="' +
      (h + 20) +
      '"><rect x="-10" y="-10" width="' +
      (w + 20) +
      '" height="' +
      (h + 20) +
      '" fill="url(#' +
      id +
      'rg)"/></mask>';
    out = '<g mask="url(#' + id + 'rm)">' + out + '</g>';
  }
  if (fx.init) {
    const [x, y] = fx.init;
    out +=
      '<path transform="translate(' +
      (x * w).toFixed(1) +
      ' ' +
      (y * h).toFixed(1) +
      ') rotate(-8)" d="M0,6 C2,-6 5,-9 6,-2 C6.5,3 3,8 2,4 C1,0 7,-6 9,-1 C10,2 9,6 11,5 C13,4 13,-3 16,-2 C18,-1 16,5 19,4 C21,3 22,0 25,-1 M-2,10 C6,8 14,9 24,7" fill="none" stroke="#1D2A55" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" opacity="0.92"/>';
  }
  return (
    '<div layer-name="Stamp ' +
    s.iso +
    ' · ' +
    s.en +
    '" style="position:relative;width:' +
    W2 +
    'px;height:' +
    H2 +
    'px;transform:rotate(' +
    (s.rot || 0) +
    'deg);opacity:0.96;mix-blend-mode:multiply"><svg width="' +
    W2 +
    '" height="' +
    H2 +
    '" viewBox="0 0 ' +
    w.toFixed(1) +
    ' ' +
    h.toFixed(1) +
    '" style="overflow:visible"><defs>' +
    defs +
    '</defs>' +
    out +
    '</svg></div>'
  );
};
// base metrics (stamp units)
const M0 = {
  S: 12.5,
  T: 10,
  H: 30,
  lsS: 0.7,
  lsH: -0.2,
  gap: 4.2,
  ruleGap: 3.6,
  o: 4.0,
  i: 2.4,
  rg: 3.0,
  padX: 6,
  padY: 5,
  box: 2.6,
  boxPad: 3.6,
};
const Lw = (s, fs, ls) => tw(s, fs, ls);
// stack of lines -> {w,h,draw(cx,y0,c)}
const stack = (items) => {
  const m = M0;
  let h = 0,
    w = 0;
  const parts = [];
  items.forEach((it, i) => {
    let ih, iw;
    if (it.t === 'rule') {
      ih = 1.8;
      iw = 0;
    } else if (it.t === 'box') {
      const fs = it.fs || m.H;
      ih = capH(fs) + 2 * (m.boxPad + m.box);
      iw = Lw(it.s, fs, m.lsH) + 2 * (m.boxPad + m.box) + 6;
    } else {
      const fs = it.t === 'hero' ? it.fs || m.H : it.t === 'tiny' ? m.T : m.S;
      ih = capH(fs);
      iw = Lw(it.s, fs, it.t === 'hero' ? m.lsH : m.lsS) + (it.extra || 0);
    }
    const g =
      i === 0
        ? 0
        : it.t === 'rule' || items[i - 1].t === 'rule'
          ? m.ruleGap
          : m.gap;
    h += g;
    parts.push({ it, y: h, ih, iw });
    h += ih;
    w = Math.max(w, iw);
  });
  return {
    w,
    h,
    parts,
    draw: (cx, y0, c, ruleW) =>
      parts
        .map(({ it, y, ih, iw }) => {
          const Y = y0 + y;
          const f = it.slab ? SLAB : FONT;
          if (it.t === 'rule')
            return (
              '<rect x="' +
              (cx - ruleW / 2).toFixed(1) +
              '" y="' +
              Y.toFixed(1) +
              '" width="' +
              ruleW.toFixed(1) +
              '" height="1.8" fill="' +
              c +
              '"/>'
            );
          if (it.t === 'box') {
            const fs = it.fs || M0.H;
            const bw = it.full ? ruleW : iw;
            return (
              '<rect x="' +
              (cx - bw / 2 + M0.box / 2).toFixed(1) +
              '" y="' +
              (Y + M0.box / 2).toFixed(1) +
              '" width="' +
              (bw - M0.box).toFixed(1) +
              '" height="' +
              (ih - M0.box).toFixed(1) +
              '" fill="none" stroke="' +
              c +
              '" stroke-width="' +
              M0.box +
              '"/>' +
              T(cx, Y + M0.box + M0.boxPad + capH(fs), it.s, fs, c, {
                ls: M0.lsH,
                f,
              })
            );
          }
          const fs =
            it.t === 'hero' ? it.fs || M0.H : it.t === 'tiny' ? M0.T : M0.S;
          const tx = T(cx + (it.dx || 0), Y + capH(fs), it.s, fs, c, {
            w: 700,
            ls: it.t === 'hero' ? M0.lsH : M0.lsS,
            f,
          });
          return (
            (it.pre || '') +
            (it.tilt
              ? '<g transform="rotate(' +
                it.tilt +
                ' ' +
                cx.toFixed(1) +
                ' ' +
                (Y + capH(fs) / 2).toFixed(1) +
                ') translate(' +
                (it.tdx || 0) +
                ' 0)">' +
                tx +
                '</g>'
              : tx)
          );
        })
        .join(''),
  };
};
const lines = (s) => {
  const a = [];
  if (s.top) a.push({ t: 'small', s: s.top });
  a.push(
    s.box
      ? { t: 'box', s: s.hero, full: 1, slab: s.slab }
      : {
          t: 'hero',
          s: s.hero,
          slab: s.slab,
          tilt: s.fx && s.fx.tilt,
          tdx: s.fx && s.fx.tdx,
        },
  );
  if (s.rule) a.push({ t: 'rule' });
  if (s.bot) a.push({ t: 'small', s: s.bot });
  if (s.ser) a.push({ t: 'tiny', s: s.ser });
  return a;
};
const ringFs = (ri, top, bot, max = 13.5, span = 2.5) => {
  let r = ri;
  const f = (t) => (span * (r + 3) - 0.6 * ([...t].length - 1)) / tw(t, 1, 0);
  for (;;) {
    const fs = Math.min(max, f(top), f(bot));
    if (fs >= 10) return [r, fs];
    r += 2;
  }
};
const grow = (mk, ri, fs0) => {
  let fs = fs0,
    st = mk(fs);
  for (let f = fs0; f < 44; f += 0.5) {
    const t = mk(f);
    if (t.w + 10 > 2 * Math.sqrt(Math.max(0, ri * ri - (t.h / 2) ** 2))) break;
    fs = f;
    st = t;
  }
  return st;
};
const ring2 = (x, y, w, h, r, c, shape) => {
  const m = M0;
  const o = m.o,
    i = m.i,
    g = m.rg;
  const r1 = r,
    r2 = Math.max(0, r - o / 2 - g - i / 2);
  const R = (X, Y, Wd, Hd, rr, sw) =>
    '<rect x="' +
    X.toFixed(1) +
    '" y="' +
    Y.toFixed(1) +
    '" width="' +
    Wd.toFixed(1) +
    '" height="' +
    Hd.toFixed(1) +
    '" rx="' +
    rr.toFixed(1) +
    '" fill="none" stroke="' +
    c +
    '" stroke-width="' +
    sw +
    '"/>';
  return (
    R(x + o / 2, y + o / 2, w - o, h - o, r1, o) +
    R(
      x + o + g + i / 2,
      y + o + g + i / 2,
      w - 2 * (o + g) - i,
      h - 2 * (o + g) - i,
      r2,
      i,
    )
  );
};
const TPL = {};
// microtext frame: the border is a band of repeated border words; the country name runs edge to edge inside
const rep = (str, fs, ls, L) => {
  let o = '';
  while (tw(o + str, fs, ls) < L) o += str;
  let k = '';
  for (const ch of str) {
    if (tw(o + k + ch, fs, ls) > L) break;
    k += ch;
  }
  return o + k;
};
const fitB = (str, fs, ls, L) => {
  const seg = str
    .split(' · ')
    .map((x) => x.trim())
    .filter(Boolean);
  const ph = seg.join(' · ');
  const tiers = [[], [], []];
  for (let n = 1; n <= 12; n++) tiers[0].push(Array(n).fill(ph).join(' · '));
  for (let k = 1; k < seg.length; k++) {
    const p = seg.slice(0, k).join(' · ');
    for (let n = 1; n <= 6; n++) tiers[1].push(Array(n).fill(p).join(' · '));
  }
  for (const a of seg)
    for (let n = 1; n <= 8; n++) tiers[2].push(Array(n).fill(a).join(' · '));
  const ev = (t) => {
    const n = [...t].length;
    return { t, ls: ls + (L - tw(t, fs, ls)) / Math.max(1, n - 1) };
  };
  for (const tier of tiers) {
    let best = null;
    for (const t of tier) {
      const e = ev(t);
      if (e.ls < -0.1 || e.ls > 1.8) continue;
      if (!best || Math.abs(e.ls - ls) < Math.abs(best.ls - ls)) best = e;
    }
    if (best) return best;
  }
  let best = null;
  for (const t of tiers.flat()) {
    const e = ev(t);
    if (e.ls < -0.25) continue;
    if (!best || Math.abs(e.ls - ls) < Math.abs(best.ls - ls)) best = e;
  }
  return best || { t: seg[0], ls };
};
TPL.micro = (s) => {
  const c = s.c,
    mf = 7.6,
    ls = 0.5,
    band = capH(mf) + 5,
    sw = 2.2;
  const hf = s.hfs || 40;
  const hw = tw(s.hero, hf, -0.6) * 1.05;
  const dbw0 = tw(s.date || s.word, 12.5, 0.5) + 12;
  const innerW = Math.max(hw + 16, tw(s.small || '', 11, 0.8) + dbw0 + 28);
  const dbw = tw(s.date || s.word, 12.5, 0.5) + 12;
  const innerH = capH(hf) + 7 + 20 + 8;
  const w = innerW + 2 * (band + sw * 2),
    h = innerH + 2 * (band + sw * 2);
  const id = 'mt' + s.iso + ++N;
  let b =
    '<rect x="' +
    sw / 2 +
    '" y="' +
    sw / 2 +
    '" width="' +
    (w - sw) +
    '" height="' +
    (h - sw) +
    '" rx="3" fill="none" stroke="' +
    c +
    '" stroke-width="' +
    sw +
    '"/><rect x="' +
    (sw + band + sw / 2) +
    '" y="' +
    (sw + band + sw / 2) +
    '" width="' +
    (w - 2 * (sw + band) - sw) +
    '" height="' +
    (h - 2 * (sw + band) - sw) +
    '" fill="none" stroke="' +
    c +
    '" stroke-width="' +
    sw +
    '"/>';
  const mid = sw + band / 2 + capH(mf) / 2;
  const L1 = w - 2 * (sw * 2 + band + 3),
    L2 = h - 2 * (sw * 2 + band + 3);
  const f1 = fitB(s.micro, mf, ls, L1),
    f2 = fitB(s.sideMicro || s.micro, mf, ls, L2);
  if (process.env.MET)
    console.error(s.iso, JSON.stringify(f1), JSON.stringify(f2));
  b +=
    T(w / 2, mid, f1.t, mf, c, { ls: +f1.ls.toFixed(2) }) +
    T(w / 2, h - mid + capH(mf), f1.t, mf, c, { ls: +f1.ls.toFixed(2) }) +
    '<g transform="translate(' +
    (sw + band / 2 + capH(mf) / 2) +
    ' ' +
    h / 2 +
    ') rotate(-90)">' +
    T(0, 0, f2.t, mf, c, { ls: +f2.ls.toFixed(2) }) +
    '</g><g transform="translate(' +
    (w - sw - band / 2 - capH(mf) / 2) +
    ' ' +
    h / 2 +
    ') rotate(90)">' +
    T(0, 0, f2.t, mf, c, { ls: +f2.ls.toFixed(2) }) +
    '</g>';
  const x0 = sw * 2 + band + 6,
    y0 = sw * 2 + band + 5;
  b +=
    T(w / 2, y0 + capH(hf), s.hero, hf, c, { ls: -0.6 }) +
    '<rect x="' +
    x0 +
    '" y="' +
    (y0 + capH(hf) + 5) +
    '" width="' +
    (w - 2 * x0) +
    '" height="1.8" fill="' +
    c +
    '"/>';
  b +=
    T(x0, y0 + capH(hf) + 11 + capH(11) + 3, s.small, 11, c, {
      ls: 0.8,
      anchor: 'start',
    }) +
    '<rect x="' +
    (w - x0 - dbw) +
    '" y="' +
    (y0 + capH(hf) + 10) +
    '" width="' +
    dbw +
    '" height="20" fill="' +
    c +
    '"/>' +
    T(
      w - x0 - dbw / 2,
      y0 + capH(hf) + 10 + 10 + capH(12.5) / 2,
      s.date || s.word,
      12.5,
      '#FBFAF6',
      { ls: 0.5 },
    );
  return wrap(s, w, h, b);
};
TPL.microC = (s) => {
  const c = s.c,
    mf = 8,
    ls = 0.5;
  const hf0 = s.hfs || 32;
  const items = [
    { t: 'hero', s: s.hero, fs: hf0 },
    { t: 'rule' },
    { t: 'small', s: s.date || s.word },
  ];
  let st = stack(items);
  let ri = Math.hypot((st.w + 6) / 2, st.h / 2) + 3;
  st = grow(
    (f) => stack(items.map((x) => (x.t === 'hero' ? { ...x, fs: f } : x))),
    ri,
    hf0,
  );
  const band = capH(mf) + 5;
  const R = ri + 1.2 + band + 2.4;
  const D = 2 * R + 2;
  const cx = D / 2,
    cy = D / 2;
  const circ = 2 * Math.PI * (ri + 1.2 + 2.2);
  const uw = [...s.micro].reduce((t, ch) => t + cw(ch, mf, ls, FONT), 0);
  const nrep = Math.max(2, Math.round(circ / uw));
  if (process.env.MET)
    console.error(s.iso, circ.toFixed(0), uw.toFixed(0), nrep);
  const ringTxt = s.micro.repeat(nrep);
  const xs = (circ - uw * nrep) / [...ringTxt].length;
  const ring = (() => {
    let o = '';
    let a = -Math.PI / 2;
    const r = ri + 1.2 + 2.2;
    for (const ch of ringTxt) {
      const d = (cw(ch, mf, ls, FONT) + xs) / r;
      const m = a + d / 2 - ls / 2 / r;
      if (ch !== ' ')
        o +=
          '<text x="0" y="0" text-anchor="middle" transform="translate(' +
          (cx + r * Math.cos(m)).toFixed(2) +
          ' ' +
          (cy + r * Math.sin(m)).toFixed(2) +
          ') rotate(' +
          ((m * 180) / Math.PI + 90).toFixed(2) +
          ')" font-family="' +
          FONT +
          '" font-weight="700" font-size="' +
          mf +
          '" fill="' +
          c +
          '">' +
          esc(ch) +
          '</text>';
      a += d;
    }
    return o;
  })();
  const b =
    '<circle cx="' +
    cx +
    '" cy="' +
    cy +
    '" r="' +
    (R - 1.2) +
    '" fill="none" stroke="' +
    c +
    '" stroke-width="2.4"/><circle cx="' +
    cx +
    '" cy="' +
    cy +
    '" r="' +
    ri +
    '" fill="none" stroke="' +
    c +
    '" stroke-width="2.4"/>' +
    ring +
    st.draw(cx, cy - st.h / 2, c, st.w);
  return wrap(s, D, D, b);
};
// ---------- H-free, all countries (extends gen6.mjs HF to every country in lib/countries.ts) ----------
// The first 12 are gen6.mjs's HF list verbatim. Dates only where the site's data has one (WWW-2 round 5).
const HF = [
  {
    iso: 'AUT',
    en: 'Austria',
    tpl: 'micro',
    c: RED,
    rot: -3,
    hero: 'ÖSTERREICH',
    micro: 'EINREISE · ENTRY · ',
    small: 'REPUBLIK',
    date: '07 DEC 2025',
  },
  {
    iso: 'BEL',
    en: 'Belgium',
    tpl: 'microC',
    c: MUS,
    rot: 4,
    hero: 'BELGIQUE',
    micro: 'ENTRÉE · AANKOMST · BELGIË · ',
    date: '01 DEC 2025',
  },
  {
    iso: 'BIH',
    en: 'Bosnia',
    tpl: 'micro',
    c: TEAL,
    rot: 2,
    hero: 'BOSNIA',
    micro: 'BOSNA I HERCEGOVINA · ULAZ · ',
    small: 'ULAZ · ENTRY',
    word: 'BiH',
  },
  {
    iso: 'BGR',
    en: 'Bulgaria',
    tpl: 'microC',
    c: PINK,
    rot: -4,
    hero: 'БЪЛГАРИЯ',
    micro: 'ВХОД · ENTRY · BULGARIA · ',
    word: 'ВХОД',
  },
  {
    iso: 'HRV',
    en: 'Croatia',
    tpl: 'micro',
    c: IKB,
    rot: 3,
    hero: 'HRVATSKA',
    micro: 'REPUBLIKA HRVATSKA · IZLAZ · ',
    small: 'IZLAZ · EXIT',
    date: '05 AUG 2025',
  },
  {
    iso: 'CYP',
    en: 'Cyprus',
    tpl: 'microC',
    c: GRN,
    rot: 3,
    hero: 'ΚΥΠΡΟΣ',
    micro: 'ΑΦΙΞΗ · ARRIVAL · CYPRUS · ',
    word: 'CYPRUS',
  },
  {
    iso: 'CZE',
    en: 'Czechia',
    tpl: 'micro',
    c: VBL,
    rot: -2,
    hero: 'ČESKO',
    micro: 'ČESKÁ REPUBLIKA · VSTUP · ',
    small: 'VSTUP · ENTRY',
    word: 'CZ',
  },
  {
    iso: 'DNK',
    en: 'Denmark',
    tpl: 'micro',
    c: RED,
    rot: 2,
    hero: 'DANMARK',
    micro: 'INDREJSE · ARRIVAL · ',
    small: 'KONGERIGET',
    word: 'DK',
  },
  {
    iso: 'FIN',
    en: 'Finland',
    tpl: 'microC',
    c: PUR,
    rot: -3,
    hero: 'SUOMI',
    micro: 'MAAHANTULO · ENTRY · FINLAND · ',
    word: 'FINLAND',
  },
  {
    iso: 'FRA',
    en: 'France',
    tpl: 'micro',
    c: IKB,
    rot: -3,
    hero: 'FRANCE',
    micro: 'RÉPUBLIQUE FRANÇAISE · ENTRÉE · ',
    small: 'ENTRÉE',
    word: 'F',
  },
  {
    iso: 'DEU',
    en: 'Germany',
    tpl: 'micro',
    c: BRN,
    rot: 2,
    hero: 'DEUTSCHLAND',
    hfs: 36,
    micro: 'BUNDESREPUBLIK · EINREISE · ',
    small: 'EINREISE',
    word: 'D',
  },
  {
    iso: 'GRC',
    en: 'Greece',
    tpl: 'microC',
    c: OLV,
    rot: 4,
    hero: 'ΕΛΛΑΣ',
    micro: 'ΕΛΛΗΝΙΚΗ ΔΗΜΟΚΡΑΤΙΑ · ΑΦΙΞΗ · ',
    word: 'ARRIVAL',
  },
  {
    iso: 'HUN',
    en: 'Hungary',
    tpl: 'micro',
    rot: -2,
    hero: 'MAGYARORSZÁG',
    hfs: 34,
    micro: 'MAGYARORSZÁG · BELÉPÉS · ',
    small: 'BELÉPÉS · ENTRY',
    word: 'H',
  },
  {
    iso: 'IRL',
    en: 'Ireland',
    tpl: 'microC',
    rot: 3,
    hero: 'ÉIRE',
    micro: 'IMMIGRATION · IRELAND · ',
    date: '22 MAY 2025',
  },
  {
    iso: 'ITA',
    en: 'Italy',
    tpl: 'micro',
    rot: -3,
    hero: 'ITALIA',
    micro: 'REPUBBLICA ITALIANA · INGRESSO · ',
    small: 'INGRESSO',
    date: '22 JAN 2025',
  },
  {
    iso: 'LIE',
    en: 'Liechtenstein',
    tpl: 'micro',
    rot: 2,
    hero: 'LIECHTENSTEIN',
    hfs: 32,
    micro: 'FÜRSTENTUM LIECHTENSTEIN · EINREISE · ',
    small: 'EINREISE',
    word: 'FL',
  },
  {
    iso: 'MLT',
    en: 'Malta',
    tpl: 'microC',
    rot: -4,
    hero: 'MALTA',
    micro: 'DĦUL · ARRIVAL · MALTA · ',
    word: 'DĦUL',
  },
  {
    iso: 'MCO',
    en: 'Monaco',
    tpl: 'microC',
    rot: 3,
    hero: 'MONACO',
    micro: 'PRINCIPAUTÉ DE MONACO · ENTRÉE · ',
    word: 'ENTRÉE',
  },
  {
    iso: 'NLD',
    en: 'Netherlands',
    tpl: 'micro',
    rot: -2,
    hero: 'NEDERLAND',
    micro: 'KONINKRIJK DER NEDERLANDEN · AANKOMST · ',
    small: 'AANKOMST',
    date: '12 NOV 2024',
  },
  {
    iso: 'NOR',
    en: 'Norway',
    tpl: 'micro',
    rot: 3,
    hero: 'NORGE',
    micro: 'KONGERIKET NORGE · INNREISE · ',
    small: 'INNREISE · ENTRY',
    word: 'N',
  },
  {
    iso: 'POL',
    en: 'Poland',
    tpl: 'micro',
    rot: -3,
    hero: 'POLSKA',
    micro: 'RZECZPOSPOLITA POLSKA · WJAZD · ',
    small: 'WJAZD · ENTRY',
    date: '07 AUG 2026',
  },
  {
    iso: 'PRT',
    en: 'Portugal',
    tpl: 'microC',
    rot: 4,
    hero: 'PORTUGAL',
    micro: 'REPÚBLICA PORTUGUESA · ENTRADA · ',
    word: 'ENTRADA',
  },
  {
    iso: 'ROU',
    en: 'Romania',
    tpl: 'micro',
    rot: -2,
    hero: 'ROMÂNIA',
    micro: 'FRONTIERA · INTRARE · ROMÂNIA · ',
    small: 'INTRARE · ENTRY',
    word: 'RO',
  },
  {
    iso: 'SMR',
    en: 'San Marino',
    tpl: 'microC',
    rot: 3,
    hero: 'SAN MARINO',
    micro: 'REPUBBLICA DI SAN MARINO · INGRESSO · ',
    word: 'INGRESSO',
  },
  {
    iso: 'SRB',
    en: 'Serbia',
    tpl: 'micro',
    rot: -3,
    hero: 'СРБИЈА',
    micro: 'РЕПУБЛИКА СРБИЈА · УЛАЗ · ',
    small: 'УЛАЗ · ENTRY',
    word: 'SRB',
  },
  {
    iso: 'SVK',
    en: 'Slovakia',
    tpl: 'micro',
    rot: 2,
    hero: 'SLOVENSKO',
    micro: 'SLOVENSKÁ REPUBLIKA · VSTUP · ',
    small: 'VSTUP · ENTRY',
    word: 'SK',
  },
  {
    iso: 'SVN',
    en: 'Slovenia',
    tpl: 'microC',
    rot: -4,
    hero: 'SLOVENIJA',
    micro: 'REPUBLIKA SLOVENIJA · VSTOP · ',
    word: 'VSTOP',
  },
  {
    iso: 'ESP',
    en: 'Spain',
    tpl: 'micro',
    rot: 3,
    hero: 'ESPAÑA',
    micro: 'REINO DE ESPAÑA · ENTRADA · ',
    small: 'ENTRADA',
    word: 'E',
  },
  {
    iso: 'SWE',
    en: 'Sweden',
    tpl: 'microC',
    rot: -3,
    hero: 'SVERIGE',
    micro: 'KONUNGARIKET SVERIGE · INRESA · ',
    date: 'SEP 2022',
  },
  {
    iso: 'CHE',
    en: 'Switzerland',
    tpl: 'micro',
    rot: 2,
    hero: 'HELVETIA',
    micro: 'SCHWEIZ · SUISSE · SVIZZERA · EINREISE · ',
    small: 'EINREISE · ENTRÉE',
    word: 'CH',
  },
  {
    iso: 'TUR',
    en: 'Turkey',
    tpl: 'microC',
    rot: 4,
    hero: 'TÜRKİYE',
    micro: 'TÜRKİYE CUMHURİYETİ · GİRİŞ · ',
    word: 'GİRİŞ',
  },
  {
    iso: 'GBR',
    en: 'United Kingdom',
    tpl: 'micro',
    rot: -2,
    hero: 'UNITED KINGDOM',
    hfs: 30,
    micro: 'IMMIGRATION OFFICER · LEAVE TO ENTER · ',
    small: 'LEAVE TO ENTER',
    word: 'UK',
  },
  {
    iso: 'VAT',
    en: 'Vatican',
    tpl: 'microC',
    rot: 3,
    hero: 'VATICANO',
    micro: 'CITTÀ DEL VATICANO · INGRESSO · ',
    word: 'INGRESSO',
  },
  {
    iso: 'ISR',
    en: 'Israel',
    tpl: 'micro',
    rot: -3,
    hero: 'ISRAEL',
    micro: 'ENTRY · ARRIVAL · ISRAEL · ',
    small: 'ENTRY · ARRIVAL',
    word: 'IL',
  },
  {
    iso: 'MAR',
    en: 'Morocco',
    tpl: 'microC',
    rot: 2,
    hero: 'MAROC',
    micro: 'ROYAUME DU MAROC · ENTRÉE · ',
    word: 'ENTRÉE',
  },
  {
    iso: 'CAN',
    en: 'Canada',
    tpl: 'micro',
    rot: -2,
    hero: 'CANADA',
    micro: 'IMMIGRATION · ADMITTED · ADMIS · ',
    small: 'ADMITTED · ADMIS',
    word: 'CAN',
  },
  {
    iso: 'USA',
    en: 'United States',
    tpl: 'micro',
    rot: 3,
    hero: 'UNITED STATES',
    hfs: 32,
    micro: 'UNITED STATES OF AMERICA · ADMITTED · ',
    small: 'ADMITTED',
    date: '15 OCT 2024',
  },
  {
    iso: 'ARG',
    en: 'Argentina',
    tpl: 'microC',
    rot: -3,
    hero: 'ARGENTINA',
    micro: 'MIGRACIONES · ENTRADA · ',
    word: 'ENTRADA',
  },
  {
    iso: 'BRA',
    en: 'Brazil',
    tpl: 'micro',
    rot: 2,
    hero: 'BRASIL',
    micro: 'REPÚBLICA FEDERATIVA DO BRASIL · ENTRADA · ',
    small: 'ENTRADA',
    date: 'JAN 2025',
  },
  {
    iso: 'PRY',
    en: 'Paraguay',
    tpl: 'microC',
    rot: 4,
    hero: 'PARAGUAY',
    micro: 'REPÚBLICA DEL PARAGUAY · ENTRADA · ',
    date: 'JAN 2025',
  },
  {
    iso: 'URY',
    en: 'Uruguay',
    tpl: 'micro',
    rot: -3,
    hero: 'URUGUAY',
    micro: 'REPÚBLICA ORIENTAL DEL URUGUAY · INGRESO · ',
    small: 'INGRESO · ENTRADA',
    word: 'UY',
  },
  {
    iso: 'JPN',
    en: 'Japan',
    tpl: 'microC',
    rot: -4,
    hero: '日本',
    micro: 'LANDING PERMISSION · JAPAN · ',
    word: 'JAPAN',
  },
  {
    iso: 'MYS',
    en: 'Malaysia',
    tpl: 'micro',
    rot: 3,
    hero: 'MALAYSIA',
    micro: 'IMIGRESEN MALAYSIA · KETIBAAN · ',
    small: 'KETIBAAN · ARRIVAL',
    word: 'MY',
  },
  {
    iso: 'SGP',
    en: 'Singapore',
    tpl: 'microC',
    rot: -3,
    hero: 'SINGAPORE',
    micro: 'REPUBLIC OF SINGAPORE · IMMIGRATION · ',
    word: 'ARRIVAL',
  },
  {
    iso: 'THA',
    en: 'Thailand',
    tpl: 'micro',
    rot: 2,
    hero: 'THAILAND',
    micro: 'KINGDOM OF THAILAND · IMMIGRATION · ',
    small: 'ARRIVAL',
    word: 'TH',
  },
  {
    iso: 'VNM',
    en: 'Vietnam',
    tpl: 'microC',
    rot: -2,
    hero: 'VIỆT NAM',
    micro: 'NHẬP CẢNH · ENTRY · VIETNAM · ',
    word: 'ENTRY',
  },
  {
    iso: 'CHN',
    en: 'China',
    tpl: 'micro',
    rot: 3,
    hero: '中国',
    micro: '入境 · ENTRY · CHINA · ',
    small: '入境 · ENTRY',
    word: 'CN',
  },
];
// inks for the added countries: B's palette, never the same as the previous four stamps
const PAL = [RED, IKB, GRN, MUS, PUR, PINK, TEAL, BRN, ORG, VBL, OLV, SKY, MAG];
HF.forEach((s, i) => {
  if (s.c) return;
  const near = HF.slice(Math.max(0, i - 4), i).map((x) => x.c);
  s.c = PAL.slice(i % PAL.length)
    .concat(PAL)
    .find((c) => !near.includes(c));
});
export const STAMPS = Object.fromEntries(HF.map((s) => [s.iso, TPL[s.tpl](s)]));
export const HF_LIST = HF;
