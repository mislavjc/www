import fs__ from 'fs';
const EM__ = JSON.parse(
  fs__.readFileSync(new URL('./ref/emblem.json', import.meta.url), 'utf8'),
);
let emN__ = 0;

const GOLD = '#EAC488',
  GOLD2 = '#F6D9A0',
  COVER = '#1E1C20';
const INK = {
  ikb: '#002FA7',
  deep: '#00186B',
  wash: '#5A74C8',
  black: '#1A1A1A',
  stone: '#8A8580',
  red: '#D7262E',
  green: '#1E9449',
  magenta: '#E0198A',
  orange: '#EE7F1B',
  purple: '#6A3EA1',
  brown: '#7A4B2A',
  sky: '#1E96C8',
};
const MONTHS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];
export const genDate = (c) => {
  const h = c.charCodeAt(0) + c.charCodeAt(1) + c.charCodeAt(2);
  return (
    String((h % 28) + 1).padStart(2, '0') +
    ' ' +
    MONTHS[h % 12] +
    ' ' +
    (2019 + (h % 6))
  );
};
const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let uid = 0;
export const T = (x, y, s, size, o = {}) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-family="' +
  (o.font || 'Archivo') +
  '" font-weight="' +
  (o.w || 700) +
  '" font-size="' +
  size +
  '" fill="' +
  (o.fill || 'currentColor') +
  '"' +
  (o.ls ? ' letter-spacing="' + o.ls + '"' : '') +
  ' font-stretch="' +
  (o.st || 100) +
  '%" text-anchor="' +
  (o.anchor || 'middle') +
  '"' +
  (o.italic ? ' font-style="italic"' : '') +
  (o.tr ? ' transform="' + o.tr + '"' : '') +
  '>' +
  esc(s) +
  '</text>';
export const arc = (cx, cy, r, str, size0, o = {}) => {
  const maxSpan = ((o.maxSpan || 150) * Math.PI) / 180;
  const n0 = str.length;
  const size = Math.min(
    size0,
    ((maxSpan * r) / Math.max(n0 - 1, 1) - (o.ls || 0)) / 0.7,
  );
  const step = o.step || (size * 0.7 + (o.ls || 0)) / r;
  const n = str.length;
  const span = step * (n - 1);
  let out = '';
  for (let i = 0; i < n; i++) {
    const ch = str[i];
    if (ch === ' ') continue;
    if (!o.bottom) {
      const th = ((o.center || 0) * Math.PI) / 180 - span / 2 + i * step;
      const rt = r - size * 0.74;
      const x = cx + rt * Math.sin(th),
        y = cy - rt * Math.cos(th);
      out += T(x.toFixed(1), y.toFixed(1), ch, size, {
        ...o,
        tr:
          'rotate(' +
          ((th * 180) / Math.PI).toFixed(1) +
          ' ' +
          x.toFixed(1) +
          ' ' +
          y.toFixed(1) +
          ')',
      });
    } else {
      const th = Math.PI + span / 2 - i * step;
      const rr = r;
      const x = cx + rr * Math.sin(th),
        y = cy - rr * Math.cos(th);
      out += T(x.toFixed(1), y.toFixed(1), ch, size, {
        ...o,
        tr:
          'rotate(' +
          (((th - Math.PI) * 180) / Math.PI).toFixed(1) +
          ' ' +
          x.toFixed(1) +
          ' ' +
          y.toFixed(1) +
          ')',
      });
    }
  }
  return out;
};
const inkFilter = (id, seed, strength) =>
  '<filter id="' +
  id +
  '" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="' +
  seed +
  '" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="' +
  (strength || 1.5) +
  '" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="' +
  (seed + 3) +
  '" result="f"/><feColorMatrix in="f" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3 2.55" result="fm"/><feComposite in="d" in2="fm" operator="in" result="d2"/><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="3" seed="' +
  (seed + 7) +
  '" result="b"/><feColorMatrix in="b" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.3 1.5" result="m"/><feComposite in="d2" in2="m" operator="in"/></filter>';
export const stampWrap = (
  name,
  { x, y, w, h, rot = 0, op = 0.93, color, seed = 3, strength },
  inner,
) => {
  const id = 'ink' + ++uid + '_' + seed;
  return (
    '<div layer-name="' +
    esc(name) +
    '" style="position:absolute;left:' +
    x +
    'px;top:' +
    y +
    'px;width:' +
    w +
    'px;height:' +
    h +
    'px;transform:rotate(' +
    rot +
    'deg);opacity:' +
    op +
    ';mix-blend-mode:multiply"><svg width="' +
    w +
    '" height="' +
    h +
    '" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '" style="color:' +
    color +
    '"><defs>' +
    inkFilter(id, seed, strength) +
    '</defs><g filter="url(#' +
    id +
    ')" fill="none" stroke="' +
    color +
    '">' +
    inner +
    '</g></svg></div>'
  );
};
const plane = (x, y, s, c, dir = 1) =>
  '<path transform="translate(' +
  x +
  ' ' +
  y +
  ') scale(' +
  s * dir +
  ' ' +
  s +
  ')" d="M-10,1 L-2,1 L4,9 L6,9 L3,1 L9,1 L11,4 L13,4 L12,0 L13,-4 L11,-4 L9,-1 L3,-1 L6,-9 L4,-9 L-2,-1 L-10,-1 Z" fill="' +
  c +
  '" stroke="none"/>';
const star = (cx, cy, r, c) => {
  let p = '';
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    p +=
      (cx + rr * Math.cos(a)).toFixed(1) +
      ',' +
      (cy + rr * Math.sin(a)).toFixed(1) +
      ' ';
  }
  return '<polygon points="' + p + '" fill="' + c + '" stroke="none"/>';
};
const arrow = (x, y, c, left) =>
  '<path d="M' +
  x +
  ',' +
  y +
  ' h18 m-6,-6 l6,6 l-6,6" stroke="' +
  c +
  '" stroke-width="2.2" fill="none" transform="' +
  (left ? 'rotate(180 ' + (x + 9) + ' ' + y + ')' : '') +
  '"/>';
const fit = (str, max, width, k = 0.64, st = 100) =>
  Math.min(max, width / ((String(str).length * k * st) / 100));
// ---- stamp types ----
export const S = {
  circle: (name, o) => {
    const { w, color: c, top, bottom, mid, date, sub } = o;
    const cx = w / 2,
      r = w / 2 - 4;
    return stampWrap(
      name,
      { ...o, h: w },
      '<circle cx="' +
        cx +
        '" cy="' +
        cx +
        '" r="' +
        r +
        '" stroke-width="3.2"/><circle cx="' +
        cx +
        '" cy="' +
        cx +
        '" r="' +
        (r - 6) +
        '" stroke-width="1.2"/><circle cx="' +
        cx +
        '" cy="' +
        cx +
        '" r="' +
        r * 0.58 +
        '" stroke-width="1.4"/>' +
        arc(cx, cx, r - 9, top, w * 0.07, {
          fill: c,
          w: 800,
          ls: 1,
          st: 85,
          maxSpan: 200,
        }) +
        arc(cx, cx, r - 9, bottom, w * 0.06, {
          fill: c,
          w: 700,
          bottom: true,
          ls: 1,
          st: 85,
          maxSpan: 110,
        }) +
        star(cx - r * 0.78, cx, 4, c) +
        star(cx + r * 0.78, cx, 4, c) +
        (mid
          ? T(cx, cx - w * 0.1, mid, fit(mid, w * 0.065, w * 0.44, 0.7), {
              fill: c,
              w: 800,
              ls: 1,
              st: 82,
            })
          : '') +
        T(cx, cx + w * 0.045, date, fit(date, w * 0.085, w * 0.5, 0.62), {
          fill: c,
          w: 800,
          st: 112,
        }) +
        (sub
          ? T(cx, cx + w * 0.14, sub, fit(sub, w * 0.05, w * 0.42, 0.7), {
              fill: c,
              w: 700,
              ls: 1,
              st: 78,
            })
          : ''),
    );
  },
  box: (name, o) => {
    const { w, h, color: c, head, date, foot, code, icon, r = 6 } = o;
    return stampWrap(
      name,
      o,
      '<rect x="3" y="3" width="' +
        (w - 6) +
        '" height="' +
        (h - 6) +
        '" rx="' +
        r +
        '" stroke-width="3"/><rect x="9" y="9" width="' +
        (w - 18) +
        '" height="' +
        (h - 18) +
        '" rx="' +
        Math.max(r - 4, 0) +
        '" stroke-width="1.1"/>' +
        T(w / 2, h * 0.27, head, fit(head, h * 0.12, w - 34, 0.7), {
          fill: c,
          w: 800,
          ls: 1.2,
          st: 78,
        }) +
        '<line x1="16" y1="' +
        h * 0.36 +
        '" x2="' +
        (w - 16) +
        '" y2="' +
        h * 0.36 +
        '" stroke-width="1"/>' +
        T(
          w / 2 + (icon ? 10 : 0),
          h * 0.6,
          date,
          fit(date, h * 0.2, w - (icon ? 84 : 40), 0.62),
          { fill: c, w: 800, st: 112 },
        ) +
        '<line x1="16" y1="' +
        h * 0.69 +
        '" x2="' +
        (w - 16) +
        '" y2="' +
        h * 0.69 +
        '" stroke-width="1"/>' +
        T(w / 2, h * 0.84, foot, fit(foot, h * 0.1, w - 36, 0.68), {
          fill: c,
          w: 700,
          ls: 1,
          st: 78,
        }) +
        (icon === 'plane' ? plane(26, h * 0.53, 0.9, c) : '') +
        (icon === 'arrow' ? arrow(16, h * 0.54, c) : '') +
        (icon === 'arrowL' ? arrow(16, h * 0.54, c, true) : '') +
        (code
          ? T(w - 24, h * 0.6, code, h * 0.09, {
              fill: c,
              w: 700,
              st: 112,
              anchor: 'middle',
            })
          : ''),
    );
  },
  oval: (name, o) => {
    const { w, h, color: c, top, bottom, date, mid } = o;
    const cx = w / 2,
      cy = h / 2;
    return stampWrap(
      name,
      o,
      '<ellipse cx="' +
        cx +
        '" cy="' +
        cy +
        '" rx="' +
        (cx - 3) +
        '" ry="' +
        (cy - 3) +
        '" stroke-width="3"/><ellipse cx="' +
        cx +
        '" cy="' +
        cy +
        '" rx="' +
        (cx - 10) +
        '" ry="' +
        (cy - 10) +
        '" stroke-width="1"/>' +
        T(cx, cy - h * 0.2, top, fit(top, h * 0.12, w * 0.7, 0.7), {
          fill: c,
          w: 800,
          ls: 1.2,
          st: 78,
        }) +
        T(cx, cy + h * 0.06, date, fit(date, h * 0.17, w * 0.78, 0.62), {
          fill: c,
          w: 800,
          st: 112,
        }) +
        T(cx, cy + h * 0.27, bottom, fit(bottom, h * 0.09, w * 0.6, 0.7), {
          fill: c,
          w: 700,
          ls: 1,
          st: 78,
        }) +
        (mid
          ? T(cx, cy - h * 0.06, mid, h * 0.075, {
              fill: c,
              w: 500,
              st: 100,
              italic: 1,
            })
          : ''),
    );
  },
  poly: (name, o) => {
    const { w, h, color: c, sides = 6, top, date, bottom, rotOff = 0 } = o;
    const cx = w / 2,
      cy = h / 2;
    const pts = (r) => {
      let p = '';
      for (let i = 0; i < sides; i++) {
        const a =
          (rotOff * Math.PI) / 180 + (i * 2 * Math.PI) / sides - Math.PI / 2;
        p +=
          (cx + r * Math.cos(a) * (w / h)).toFixed(1) +
          ',' +
          (cy + r * Math.sin(a)).toFixed(1) +
          ' ';
      }
      return p;
    };
    const R = h / 2 - 3;
    return stampWrap(
      name,
      o,
      '<polygon points="' +
        pts(R) +
        '" stroke-width="3" stroke-linejoin="round"/><polygon points="' +
        pts(R - 7) +
        '" stroke-width="1.1"/>' +
        T(cx, cy - h * 0.1, top, fit(top, h * 0.1, w * 0.66, 0.7), {
          fill: c,
          w: 800,
          ls: 1,
          st: 78,
        }) +
        T(cx, cy + h * 0.07, date, fit(date, h * 0.12, w * 0.7, 0.62), {
          fill: c,
          w: 800,
          st: 112,
        }) +
        T(cx, cy + h * 0.22, bottom, fit(bottom, h * 0.07, w * 0.6, 0.7), {
          fill: c,
          w: 700,
          ls: 1,
          st: 78,
        }),
    );
  },
  tri: (name, o) => {
    const { w, h, color: c, top, date, bottom } = o;
    return stampWrap(
      name,
      o,
      '<polygon points="' +
        w / 2 +
        ',4 ' +
        (w - 4) +
        ',' +
        (h - 4) +
        ' 4,' +
        (h - 4) +
        '" stroke-width="3" stroke-linejoin="round"/><polygon points="' +
        w / 2 +
        ',18 ' +
        (w - 16) +
        ',' +
        (h - 11) +
        ' 16,' +
        (h - 11) +
        '" stroke-width="1.1" stroke-linejoin="round"/>' +
        star(w / 2, h * 0.36, 6, c) +
        T(w / 2, h * 0.58, top, fit(top, h * 0.085, w * 0.5, 0.7), {
          fill: c,
          w: 800,
          ls: 1,
          st: 82,
        }) +
        T(w / 2, h * 0.73, date, fit(date, h * 0.1, w * 0.62, 0.62), {
          fill: c,
          w: 800,
          st: 112,
        }) +
        T(w / 2, h * 0.85, bottom, fit(bottom, h * 0.06, w * 0.72, 0.7), {
          fill: c,
          w: 700,
          ls: 1,
          st: 78,
        }),
    );
  },
  diamond: (name, o) => {
    const { w, color: c, top, date, bottom } = o;
    const h = w;
    return stampWrap(
      name,
      { ...o, h },
      '<polygon points="' +
        w / 2 +
        ',3 ' +
        (w - 3) +
        ',' +
        h / 2 +
        ' ' +
        w / 2 +
        ',' +
        (h - 3) +
        ' 3,' +
        h / 2 +
        '" stroke-width="3"/><polygon points="' +
        w / 2 +
        ',13 ' +
        (w - 13) +
        ',' +
        h / 2 +
        ' ' +
        w / 2 +
        ',' +
        (h - 13) +
        ' 13,' +
        h / 2 +
        '" stroke-width="1"/>' +
        T(w / 2, h * 0.42, top, fit(top, w * 0.08, w * 0.5, 0.7), {
          fill: c,
          w: 800,
          ls: 1,
          st: 82,
        }) +
        T(w / 2, h * 0.55, date, fit(date, w * 0.085, w * 0.56, 0.62), {
          fill: c,
          w: 800,
          st: 112,
        }) +
        T(w / 2, h * 0.65, bottom, fit(bottom, w * 0.055, w * 0.4, 0.7), {
          fill: c,
          w: 700,
          ls: 1,
          st: 78,
        }),
    );
  },
  postmark: (name, o) => {
    const { w, h, color: c, top, bottom, date } = o;
    const r = h / 2 - 6;
    const cx = r + 6;
    let waves = '';
    for (let k = 0; k < 5; k++) {
      const yy = h * 0.22 + k * h * 0.14;
      let d = 'M' + (cx + r + 8) + ',' + yy;
      for (let x = cx + r + 8; x < w - 6; x += 22) d += ' q5.5,-6 11,0 t11,0';
      waves += '<path d="' + d + '" stroke-width="2"/>';
    }
    return stampWrap(
      name,
      o,
      '<circle cx="' +
        cx +
        '" cy="' +
        h / 2 +
        '" r="' +
        r +
        '" stroke-width="2.6"/><circle cx="' +
        cx +
        '" cy="' +
        h / 2 +
        '" r="' +
        r * 0.62 +
        '" stroke-width="1"/>' +
        arc(cx, h / 2, r - 4, top, r * 0.2, { fill: c, w: 800, ls: 0.5 }) +
        arc(cx, h / 2, r - 4, bottom, r * 0.17, {
          fill: c,
          w: 700,
          bottom: true,
          maxSpan: 100,
        }) +
        T(cx, h / 2 + r * 0.12, date, r * 0.26, { fill: c, w: 800, st: 112 }) +
        waves,
    );
  },
  word: (name, o) => {
    const { w, h, color: c, word, sub } = o;
    return stampWrap(
      name,
      o,
      '<rect x="3" y="3" width="' +
        (w - 6) +
        '" height="' +
        (h - 6) +
        '" rx="10" stroke-width="4"/>' +
        T(
          w / 2,
          sub ? h * 0.58 : h * 0.68,
          word,
          fit(word, h * 0.42, w - 28, 0.8, 125),
          { fill: c, w: 900, ls: 3, st: 125 },
        ) +
        (sub
          ? T(w / 2, h * 0.85, sub, h * 0.17, {
              fill: c,
              w: 700,
              ls: 3,
              st: 78,
            })
          : ''),
    );
  },
  globe: (name, o) => {
    const { w, color: c, top, date, sub, square } = o;
    const h = w;
    const cx = w / 2,
      cy = h / 2,
      r = w * 0.43;
    let g = '';
    for (const k of [-0.6, -0.3, 0, 0.3, 0.6])
      g +=
        '<ellipse cx="' +
        cx +
        '" cy="' +
        cy +
        '" rx="' +
        (r * Math.cos(Math.asin(Math.abs(k)))).toFixed(1) +
        '" ry="0.01" transform="translate(0 ' +
        (k * r).toFixed(1) +
        ')" stroke-width="0.8"/>';
    for (const k of [0.35, 0.7])
      g +=
        '<ellipse cx="' +
        cx +
        '" cy="' +
        cy +
        '" rx="' +
        r * k +
        '" ry="' +
        r +
        '" stroke-width="0.8"/>';
    const land =
      '<path d="M' +
      (cx - r * 0.55) +
      ',' +
      (cy - r * 0.55) +
      ' q' +
      r * 0.3 +
      ',-' +
      r * 0.2 +
      ' ' +
      r * 0.6 +
      ',-' +
      r * 0.05 +
      ' q' +
      r * 0.25 +
      ',' +
      r * 0.15 +
      ' ' +
      r * 0.1 +
      ',' +
      r * 0.35 +
      ' q-' +
      r * 0.2 +
      ',' +
      r * 0.1 +
      ' -' +
      r * 0.05 +
      ',' +
      r * 0.4 +
      ' q-' +
      r * 0.25 +
      ',' +
      r * 0.05 +
      ' -' +
      r * 0.4 +
      ',-' +
      r * 0.2 +
      ' q-' +
      r * 0.15 +
      ',-' +
      r * 0.3 +
      ' -' +
      r * 0.25 +
      ',-' +
      r * 0.5 +
      ' Z M' +
      (cx + r * 0.25) +
      ',' +
      (cy + r * 0.05) +
      ' q' +
      r * 0.3 +
      ',-' +
      r * 0.1 +
      ' ' +
      r * 0.45 +
      ',' +
      r * 0.15 +
      ' q-' +
      r * 0.05 +
      ',' +
      r * 0.35 +
      ' -' +
      r * 0.3 +
      ',' +
      r * 0.45 +
      ' q-' +
      r * 0.2 +
      ',-' +
      r * 0.2 +
      ' -' +
      r * 0.15 +
      ',-' +
      r * 0.6 +
      ' Z" fill="' +
      c +
      '" stroke="none" opacity="0.9"/>';
    const frame = square
      ? '<rect x="3" y="3" width="' +
        (w - 6) +
        '" height="' +
        (h - 6) +
        '" stroke-width="3"/>'
      : '<circle cx="' +
        cx +
        '" cy="' +
        cy +
        '" r="' +
        (w / 2 - 3) +
        '" stroke-width="3"/>';
    return stampWrap(
      name,
      { ...o, h },
      frame +
        '<circle cx="' +
        cx +
        '" cy="' +
        cy +
        '" r="' +
        r +
        '" stroke-width="1.2"/>' +
        g +
        '<rect x="' +
        (cx - w * 0.32) +
        '" y="' +
        (cy - h * 0.13) +
        '" width="' +
        w * 0.64 +
        '" height="' +
        h * 0.36 +
        '" fill="#F7F6F2" stroke="' +
        c +
        '" stroke-width="1.2"/>' +
        T(cx, cy - h * 0.02, top, fit(top, w * 0.07, w * 0.56, 0.7), {
          fill: c,
          w: 800,
          ls: 1,
          st: 85,
          maxSpan: 200,
        }) +
        T(cx, cy + h * 0.09, date, w * 0.075, { fill: c, w: 800, st: 112 }) +
        T(cx, cy + h * 0.18, sub, fit(sub, w * 0.05, w * 0.56, 0.7), {
          fill: c,
          w: 700,
          ls: 1,
          st: 78,
        }),
    );
  },
  uk: (name, o) => {
    const { w, h, color: c, date, port } = o;
    return stampWrap(
      name,
      o,
      '<rect x="3" y="3" width="' +
        (w - 6) +
        '" height="' +
        (h - 6) +
        '" stroke-width="2.4"/>' +
        T(w / 2, h * 0.2, 'LEAVE TO ENTER FOR', h * 0.085, {
          fill: c,
          w: 700,
          ls: 1,
          st: 78,
        }) +
        T(w / 2, h * 0.33, 'SIX MONTHS', h * 0.1, { fill: c, w: 800, ls: 2 }) +
        T(w / 2, h * 0.45, 'EMPLOYMENT PROHIBITED', h * 0.065, {
          fill: c,
          w: 600,
          ls: 1,
        }) +
        '<circle cx="' +
        w / 2 +
        '" cy="' +
        h * 0.66 +
        '" r="' +
        h * 0.16 +
        '" stroke-width="1.5"/>' +
        T(w / 2, h * 0.69, date, h * 0.085, { fill: c, w: 800, st: 112 }) +
        T(w / 2, h * 0.92, port, h * 0.07, { fill: c, w: 700, ls: 1.5 }),
    );
  },
};
// ---- page chrome ----
export const guilloche = (W, H, col1, col2, seed = 0) => {
  let p = '';
  for (let k = 0; k < 18; k++) {
    let d = 'M0,' + (H * 0.15 + k * H * 0.04);
    for (let x = 0; x <= W; x += 24) {
      const y =
        H * 0.15 +
        k * H * 0.04 +
        Math.sin((x + k * 13 + seed) / 38) * 10 +
        Math.sin((x * 1.7 + k * 29) / 61) * 6;
      d += ' L' + x + ',' + y.toFixed(1);
    }
    p +=
      '<path d="' +
      d +
      '" stroke="' +
      (k % 2 ? col1 : col2) +
      '" stroke-width="0.7" fill="none"/>';
  }
  let rings = '';
  for (let k = 1; k < 9; k++)
    rings +=
      '<ellipse cx="' +
      W / 2 +
      '" cy="' +
      H * 0.55 +
      '" rx="' +
      k * W * 0.06 +
      '" ry="' +
      k * H * 0.04 +
      '" stroke="' +
      col1 +
      '" stroke-width="0.6" fill="none"/>';
  return (
    '<svg layer-name="Guilloche" width="' +
    W +
    '" height="' +
    H +
    '" viewBox="0 0 ' +
    W +
    ' ' +
    H +
    '" style="position:absolute;left:0;top:0;opacity:0.4">' +
    p +
    rings +
    '</svg>'
  );
};
export const checker = (x, y, cell, cols, rows, c, op) => {
  let s = '';
  for (let r = 0; r < rows; r++)
    for (let k = 0; k < cols; k++)
      if ((r + k) % 2 === 0)
        s +=
          '<rect x="' +
          (x + k * cell) +
          '" y="' +
          (y + r * cell) +
          '" width="' +
          cell +
          '" height="' +
          cell +
          '" fill="' +
          c +
          '"/>';
  return '<g opacity="' + op + '">' + s + '</g>';
};
export const crestOld = (color, dark, { stroke = 3 } = {}) => {
  const pieces = [];
  const icons = [
    (cx, cy) =>
      star(cx, cy - 12, 5, color) +
      '<path d="M' +
      (cx - 10) +
      ',' +
      (cy + 2) +
      ' a10,10 0 0 0 20,0 a8,7 0 0 1 -20,0 Z" fill="' +
      color +
      '"/>',
    (cx, cy) =>
      '<rect x="' +
      (cx - 15) +
      '" y="' +
      (cy - 14) +
      '" width="30" height="7" fill="' +
      color +
      '"/><rect x="' +
      (cx - 15) +
      '" y="' +
      (cy - 2) +
      '" width="30" height="7" fill="' +
      color +
      '"/><rect x="' +
      (cx - 15) +
      '" y="' +
      (cy + 10) +
      '" width="30" height="5" fill="' +
      color +
      '"/>',
    (cx, cy) =>
      [
        [-8, -12],
        [8, -12],
        [0, 4],
      ]
        .map(
          ([dx, dy]) =>
            '<path d="M' +
            (cx + dx - 6) +
            ',' +
            (cy + dy - 4) +
            ' l3,3 l3,-3 l3,3 l3,-3 v7 a6,6 0 0 1 -12,0 Z" fill="' +
            color +
            '"/>',
        )
        .join(''),
    (cx, cy) =>
      '<path d="M' +
      (cx - 13) +
      ',' +
      (cy + 12) +
      ' l3,-12 l-4,-6 l6,1 l6,-8 l2,6 l9,-2 l-3,6 l6,3 l-6,4 l1,8 h-4 l-2,-6 l-6,0 l-2,6 Z" fill="' +
      color +
      '"/>',
    (cx, cy) =>
      star(cx, cy - 12, 5, color) +
      '<path d="M' +
      (cx - 16) +
      ',' +
      (cy + 4) +
      ' h32 M' +
      (cx - 16) +
      ',' +
      (cy + 14) +
      ' h32" stroke="' +
      color +
      '" stroke-width="2"/><path d="M' +
      (cx - 14) +
      ',' +
      (cy + 9) +
      ' q6,-6 14,-2 q6,-3 12,1 l2,2 l-5,1 q-8,3 -16,0 Z" fill="' +
      color +
      '"/>',
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 8.6;
    const hh = i === 2 ? 92 : 84;
    const cx = 150,
      base = 138;
    pieces.push(
      '<g transform="rotate(' +
        a +
        ' 150 560)"><path d="M' +
        (cx - 26) +
        ',' +
        base +
        ' V' +
        (base - hh + 26) +
        ' L' +
        cx +
        ',' +
        (base - hh) +
        ' L' +
        (cx + 26) +
        ',' +
        (base - hh + 26) +
        ' V' +
        base +
        ' Z" fill="' +
        dark +
        '" stroke="' +
        color +
        '" stroke-width="' +
        stroke +
        '" stroke-linejoin="round"/>' +
        icons[i](cx, base - hh * 0.42) +
        '</g>',
    );
  }
  const shield =
    'M42,152 H258 V300 C258,372 212,410 150,420 C88,410 42,372 42,300 Z';
  let sq = '';
  for (let r = 0; r < 6; r++)
    for (let k = 0; k < 5; k++)
      if ((r + k) % 2 === 0)
        sq +=
          '<rect x="' +
          (42 + k * 43.2) +
          '" y="' +
          (152 + r * 44) +
          '" width="43.4" height="44.2" fill="' +
          color +
          '"/>';
  const id = 'sh' + ++uid;
  return (
    '<path d="M30,142 Q150,108 270,142" stroke="' +
    color +
    '" stroke-width="' +
    stroke +
    '" fill="none"/>' +
    pieces.join('') +
    '<defs><clipPath id="' +
    id +
    '"><path d="' +
    shield +
    '"/></clipPath></defs><g clip-path="url(#' +
    id +
    ')"><rect x="40" y="150" width="220" height="280" fill="' +
    dark +
    '"/>' +
    sq +
    '</g><path d="' +
    shield +
    '" fill="none" stroke="' +
    color +
    '" stroke-width="' +
    stroke +
    '"/>'
  );
};
export const chip = (color, dark) =>
  '<rect x="0" y="0" width="120" height="74" rx="3" fill="' +
  color +
  '"/><rect x="-2" y="33" width="124" height="8" fill="' +
  dark +
  '"/><circle cx="60" cy="37" r="17" fill="' +
  dark +
  '"/><circle cx="60" cy="37" r="11" fill="' +
  color +
  '"/><circle cx="60" cy="37" r="5" fill="' +
  dark +
  '"/>';
export { GOLD, GOLD2, COVER, INK, esc };

// Official 1:1 emblem (Wikimedia Commons, same paths as BK3-2), mapped into the legacy crest viewBox (-20 26 340 420).
export const crest = (color, dark) => {
  const id = 'em' + ++emN__;
  const c = EM__.crown.split('#FED286').join(color).split('#222025').join(dark);
  const sh = EM__.shield
    .split('#FED286')
    .join(color)
    .split('#222025')
    .join(dark)
    .split('shclip')
    .join(id);
  return (
    '<g layer-name="Coat of arms (1:1, BK3-2 paths)" transform="translate(41.36 38.56) scale(0.625) translate(-371 -435)"><g transform="' +
    EM__.ct +
    '">' +
    c +
    '</g><g transform="' +
    EM__.st +
    '">' +
    sh +
    '</g></g>'
  );
};
