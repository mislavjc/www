import { SPREADS } from './spreads';

type Stamp = readonly [iso3: string, x: number, y: number, clockwiseDegrees: number];

export const STAMP_PAGE_WIDTH = 384;
export const STAMP_PAGE_HEIGHT = 544;

const pages: Record<string, readonly Stamp[]> = {
  p4: [
    ['AUT', 107, 115, 2.7],
    ['BEL', 278, 123, -0.3],
    ['BIH', 108, 259, -3.7],
    ['BGR', 278, 266, 2.7],
    ['HRV', 107, 403, -0.1],
    ['CYP', 278, 410, -3.5],
  ],
  p5: [
    ['CZE', 107, 122, 3.3],
    ['DNK', 278, 129, 0.3],
    ['EST', 107, 266, -2.8],
    ['FIN', 279, 273, 4],
    ['FRA', 107, 410, 0.6],
  ],
  p6: [
    ['DEU', 108, 115, -2.3],
    ['GRC', 278, 123, 4.6],
    ['HUN', 107, 259, 1.5],
    ['IRL', 278, 266, -1.7],
    ['ITA', 108, 403, -5.7],
    ['LVA', 278, 410, 2],
  ],
  p7: [
    ['LIE', 108, 122, -1.2],
    ['LTU', 277, 129, -4.4],
    ['MLT', 107, 266, 2.7],
    ['MDA', 278, 273, -0.9],
    ['MCO', 107, 410, -3.9],
  ],
  p8: [
    ['NLD', 107, 128, 3],
    ['NOR', 278, 122, 0.2],
    ['POL', 108, 260, -2.9],
    ['PRT', 278, 266, 4.1],
    ['ROU', 108, 403, -0.1],
    ['SMR', 278, 410, -2.8],
  ],
  p9: [
    ['SRB', 107, 122, 4.1],
    ['SVK', 278, 129, 0.9],
    ['SVN', 107, 266, -1.7],
    ['ESP', 278, 273, 5.1],
    ['SWE', 107, 410, 1.7],
  ],
  p10: [
    ['CHE', 107, 128, -1.6],
    ['TUR', 278, 122, -4.7],
    ['GBR', 107, 260, 2.4],
    ['VAT', 278, 266, -1],
    ['AZE', 108, 403, -4.2],
    ['ISR', 278, 410, 2.5],
  ],
  p11: [
    ['MAR', 107, 122, -0.2],
    ['CAN', 278, 129, -3.4],
    ['USA', 107, 266, 3.3],
    ['MEX', 278, 274, -0.1],
    ['GTM', 107, 409, -2.8],
  ],
  p12: [
    ['ARG', 108, 128, 3.6],
    ['BRA', 278, 122, 0.8],
    ['PRY', 108, 260, -2.8],
    ['URY', 278, 266, 3.8],
    ['JPN', 107, 403, 1.1],
  ],
  p13: [
    ['MYS', 107, 120, -1.7],
    ['SGP', 279, 128, 4.8],
    ['THA', 107, 264, 1.8],
    ['VNM', 278, 273, -1.1],
    ['CHN', 107, 409, -4.8],
  ],
};

export function stampCodes(spread: number): readonly string[] {
  const sp = SPREADS[spread];
  return sp ? [sp.L, sp.R].flatMap((id) => (id && pages[id]?.map(([code]) => code)) || []) : [];
}

export function stampOnPage(id: string, u: number, v: number) {
  return (
    pages[id]?.find(([, x, y, degrees]) => {
      const dx = u * STAMP_PAGE_WIDTH - x;
      const dy = v * STAMP_PAGE_HEIGHT - y;
      const angle = (degrees * Math.PI) / 180;
      const c = Math.cos(angle),
        s = Math.sin(angle);
      return Math.abs(dx * c + dy * s) <= 60 && Math.abs(dy * c - dx * s) <= 72;
    })?.[0] ?? null
  );
}

export function stampBounds(id: string, code: string) {
  return pages[id]?.find(([iso]) => iso === code);
}

export function stampMarks(id: string, supported: (code: string) => boolean) {
  return (pages[id] ?? []).filter(([code]) => supported(code)).map(([, x, y]) => [x + 48, y - 58]);
}
