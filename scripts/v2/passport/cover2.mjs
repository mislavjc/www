import fs from 'fs';
const D = new URL('./', import.meta.url).pathname;
const tr = JSON.parse(fs.readFileSync(D + 'ref/traced.json'));
const em = JSON.parse(fs.readFileSync(D + 'ref/emblem.json'));
const stops =
  '<stop offset="0" stop-color="#9FA4AB"/><stop offset="0.22" stop-color="#C9CCD1"/><stop offset="0.38" stop-color="#DCDFE3"/><stop offset="0.455" stop-color="#F7F9FB"/><stop offset="0.475" stop-color="#FFFFFF"/><stop offset="0.5" stop-color="#E4E7EA"/><stop offset="0.6" stop-color="#B9BEC4"/><stop offset="0.78" stop-color="#C9CCD1"/><stop offset="1" stop-color="#9196A0"/>';
const grad = (id, tf = '') =>
  '<linearGradient id="' +
  id +
  '" gradientUnits="userSpaceOnUse" x1="120" y1="0" x2="920" y2="1477"' +
  (tf ? ' gradientTransform="' + tf + '"' : '') +
  '>' +
  stops +
  '</linearGradient>';
const inv = (m) => {
  const [a, , , d, e, f] = m.match(/[-\d.]+/g).map(Number);
  return (
    'matrix(' + 1 / a + ' 0 0 ' + 1 / d + ' ' + -e / a + ' ' + -f / d + ')'
  );
};
const EDGE = '#62676F';
// returns inner svg markup in 1040x1477 space (no outer svg)
export const coverInner = (p) => {
  const fp = (d) =>
    '<path d="' +
    d +
    '" fill="' +
    EDGE +
    '" fill-rule="evenodd" transform="translate(0.7 0.9)"/><path d="' +
    d +
    '" fill="#FFFFFF" fill-opacity="0.45" fill-rule="evenodd" transform="translate(-0.4 -0.5)"/><path d="' +
    d +
    '" fill="url(#' +
    p +
    'g)" fill-rule="evenodd"/>';
  const G = /#FED286/g;
  const crownF = em.crown.replace(G, 'url(#' + p + 'C)'),
    shieldF = em.shield
      .replace(G, 'url(#' + p + 'S)')
      .replace(/shclip/g, p + 'clip');
  const crownE = em.crown.replace(G, EDGE),
    shieldE = em.shield.replace(G, EDGE).replace(/shclip/g, p + 'clipE');
  return (
    '<defs>' +
    grad(p + 'g') +
    grad(p + 'C', inv(em.ct)) +
    grad(p + 'S', inv(em.st)) +
    '<linearGradient id="' +
    p +
    'sh" x1="0" y1="0" x2="1" y2="0.7"><stop offset="0.34" stop-color="#fff" stop-opacity="0"/><stop offset="0.47" stop-color="#E1E6F0" stop-opacity="0.035"/><stop offset="0.6" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>' +
    '<rect width="1040" height="1477" fill="#222025"/>' +
    '<g layer-name="Lettering">' +
    fp(tr.europska) +
    fp(tr.republika) +
    fp(tr.putovnica) +
    '</g>' +
    '<g layer-name="Coat of arms"><g transform="translate(0.7 0.9)"><g transform="' +
    em.ct +
    '">' +
    crownE +
    '</g><g transform="' +
    em.st +
    '">' +
    shieldE +
    '</g></g><g transform="' +
    em.ct +
    '">' +
    crownF +
    '</g><g transform="' +
    em.st +
    '">' +
    shieldF +
    '</g></g>' +
    '<g layer-name="Chip">' +
    fp(tr.chip) +
    '</g>' +
    '<rect width="1040" height="1477" fill="url(#' +
    p +
    'sh)"/>'
  );
};
export const coverSVG = (p, w, name = 'Cover (BK3-2 geometry)') =>
  '<svg layer-name="' +
  name +
  '" width="' +
  w +
  '" height="' +
  Math.round((w * 1477) / 1040) +
  '" viewBox="0 0 1040 1477" style="display:block">' +
  coverInner(p) +
  '</svg>';
