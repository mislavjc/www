import fs from 'fs';

import { guilloche, crest, checker } from './lib.mjs';
export const PW = 477,
  PH = 676,
  CW = 480,
  CH = 682;
const PAGE = '#F7F6F2';
export const page2 = (name, side, num, header, inner, bg = PAGE) => {
  const ghost =
    '<svg layer-name="Crest watermark" width="260" height="340" viewBox="-20 26 340 420" style="position:absolute;left:' +
    (PW - 260) / 2 +
    'px;top:170px;opacity:0.045">' +
    crest('#002FA7', bg, { stroke: 3 }) +
    '</svg>';
  const gut =
    side === 'L'
      ? '<div layer-name="Gutter shade" style="position:absolute;right:0;top:0;width:46px;height:' +
        PH +
        'px;background:linear-gradient(270deg, rgba(20,24,40,0.12), rgba(20,24,40,0))"></div>'
      : '<div layer-name="Gutter shade" style="position:absolute;left:0;top:0;width:46px;height:' +
        PH +
        'px;background:linear-gradient(90deg, rgba(20,24,40,0.14), rgba(20,24,40,0))"></div>';
  const strip =
    '<svg layer-name="Edge checker" width="8" height="' +
    PH +
    '" viewBox="0 0 8 ' +
    PH +
    '" style="position:absolute;' +
    (side === 'L' ? 'left:0' : 'right:0') +
    ';top:0;opacity:0.22">' +
    checker(0, 0, 4, 2, 169, '#002FA7', 1) +
    '</svg>';
  const head = header
    ? '<div layer-name="Page header" style="position:absolute;left:0;right:0;top:28px;text-align:center;font-family:Archivo;font-stretch:78%;font-weight:500;font-size:13px;letter-spacing:0.24em;color:#002FA7;opacity:0.7">' +
      header +
      '</div>'
    : '';
  const pn =
    num != null
      ? '<div layer-name="Page number" style="position:absolute;' +
        (side === 'L' ? 'left:30px' : 'right:30px') +
        ';bottom:30px;font-family:Archivo;font-stretch:78%;font-size:13px;color:#002FA7;opacity:0.7">' +
        num +
        '</div>'
      : '';
  return (
    '<div layer-name="' +
    name +
    '" style="position:relative;width:' +
    PW +
    'px;height:' +
    PH +
    'px;background:' +
    bg +
    ';overflow:hidden;flex-shrink:0">' +
    guilloche(PW, PH, '#7F95D6', '#B9C6EA', (num || 1) * 37) +
    ghost +
    strip +
    head +
    pn +
    '<div layer-name="Content" style="position:absolute;left:0;top:0;width:' +
    PW +
    'px;height:' +
    PH +
    'px">' +
    inner +
    '</div>' +
    gut +
    '</div>'
  );
};
// book frame: two covers wide, pages inset 3px (top, bottom, outer edges)
export const spread2 = (name, L, R) =>
  '<div layer-name="' +
  name +
  '" style="display:flex;padding:3px;width:' +
  CW * 2 +
  'px;height:' +
  CH +
  'px;border-radius:12px;background:#222025;box-shadow:0 30px 60px rgba(28,25,23,0.25), 0 8px 16px rgba(28,25,23,0.15)">' +
  L +
  R +
  '</div>';
// inside front cover (endpaper), stylised: no security features. SVG in 480x682 space.
export const innerCoverInner = (p) => {
  let lines = '';
  for (let k = 0; k < 46; k++) {
    let d = 'M0,' + (10 + k * 15);
    for (let x = 0; x <= 480; x += 12) {
      const y =
        10 +
        k * 15 +
        Math.sin((x + k * 17) / 30) * 5 +
        Math.sin((x * 1.9 + k * 41) / 53) * 3;
      d += ' L' + x + ',' + y.toFixed(1);
    }
    lines +=
      '<path d="' +
      d +
      '" stroke="' +
      (k % 3 ? '#9DB0D8' : '#D8A9A4') +
      '" stroke-width="0.6" fill="none" opacity="0.7"/>';
  }
  let rings = '';
  for (let k = 1; k < 14; k++)
    rings +=
      '<circle cx="240" cy="330" r="' +
      k * 15 +
      '" stroke="#9DB0D8" stroke-width="0.5" fill="none" opacity="0.6"/>';
  let chk = '';
  for (let r = 0; r < 6; r++)
    for (let c = 0; c < 40; c++)
      if ((r + c) % 2 === 0)
        chk +=
          '<rect x="' +
          c * 12 +
          '" y="' +
          (560 + r * 12) +
          '" width="12" height="12" fill="#C7D1EA"/>';
  return (
    '<rect x="0" y="0" width="480" height="682" fill="#222025"/><rect x="6" y="6" width="468" height="670" rx="2" fill="#EEF1F6"/><g clip-path="url(#' +
    p +
    'ic)"><defs><clipPath id="' +
    p +
    'ic"><rect x="6" y="6" width="468" height="670"/></clipPath></defs>' +
    lines +
    rings +
    chk +
    '<g opacity="0.12" transform="translate(150 190) scale(0.6)">' +
    crest('#002FA7', '#EEF1F6', { stroke: 4 }) +
    '</g></g>' +
    '<text x="240" y="120" text-anchor="middle" font-family="Archivo" font-size="13" font-stretch="78%" letter-spacing="3" fill="#002FA7">REPUBLIKA HRVATSKA</text>' +
    '<text x="240" y="520" text-anchor="middle" font-family="Archivo" font-size="13" fill="#3B4A6B">Ova putovnica vlasništvo je Republike Hrvatske.</text>' +
    '<text x="240" y="540" text-anchor="middle" font-family="Archivo" font-size="13" font-stretch="78%" fill="#6B7894">This passport is the property of the Republic of Croatia.</text>'
  );
};
// page 1, title page
const B = 'font-family:Archivo;font-size:13px;line-height:18px';
export const page1Content = () =>
  '<div layer-name="Title page" style="position:absolute;left:0;top:0;width:' +
  PW +
  'px;height:' +
  PH +
  'px;display:flex;flex-direction:column;align-items:center">' +
  '<div style="position:absolute;top:96px;left:0;right:0;text-align:center;display:flex;flex-direction:column;' +
  B +
  ';color:#002FA7"><span style="font-stretch:78%;letter-spacing:0.2em">EUROPSKA UNIJA</span><span style="font-stretch:125%;font-weight:600;letter-spacing:0.04em">REPUBLIKA HRVATSKA</span></div>' +
  '<svg layer-name="Coat of arms" width="120" height="148" viewBox="-20 26 340 420" style="position:absolute;left:' +
  (PW - 120) / 2 +
  'px;top:200px">' +
  crest('#002FA7', '#F7F6F2', { stroke: 5 }) +
  '</svg>' +
  '<div style="position:absolute;top:396px;left:0;right:0;text-align:center;' +
  B +
  ';color:#161616;font-stretch:125%;font-weight:600;letter-spacing:0.12em">PUTOVNICA</div>' +
  '<div style="position:absolute;top:426px;left:48px;right:48px;text-align:center;' +
  B +
  ';color:#5A74C8;font-stretch:78%;letter-spacing:0.08em">PASSPORT · PASSEPORT · PASAPORTE · PASSAPORTO · REISEPASS · PASZPORT · PAS · CESTOVNÍ PAS · PASSI · ΔΙΑΒΑΤΗΡΙΟ · PASAPORTA · PASSAPORT</div>' +
  '</div>';
