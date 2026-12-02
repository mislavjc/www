import metrics from './flyer-metrics.json';

export type FlyerFace = keyof typeof metrics;

export type FlyerLine = { text: string; face: FlyerFace; size: number };

export type FlyerLayout = {
  masthead: FlyerLine;
  bar: FlyerLine | null;
  lines: FlyerLine[];
  genres: FlyerLine | null;
};

type FaceMetrics = {
  advances: Record<string, number>;
  kerning: Record<string, number>;
};

const MEASURE = 528;
const COLUMN = 784;
const MASTHEAD_MAX = 190;
const MASTHEAD_MIN = 110;
const BAR_MAX = 120;
const GENRES_MAX = 20;
const LINE_HEIGHT = 0.92;
const BAR_LINE_HEIGHT = 0.95;
const BAR_PADDING = 13;
const HEADING = 33;
const PILL = 46;
const GENRES_LINE_HEIGHT = 1.2;
const MIN_GAP = 10;
const MAX_NAMES_PER_LINE = 3;
const SEPARATOR = ' · ';
const CYCLE: FlyerFace[] = ['anton', 'archivoCondensed', 'anton', 'oswald'];

const naturalWidth = (text: string, face: FlyerFace) => {
  const { advances, kerning } = metrics[face] as FaceMetrics;
  const chars = Array.from(text.toUpperCase());
  return chars.reduce(
    (width, char, i) =>
      width +
      (advances[char] ?? 0.55) +
      (kerning[char + (chars[i + 1] ?? '')] ?? 0),
    0,
  );
};

const fit = (text: string, face: FlyerFace, max = Infinity): FlyerLine => ({
  text,
  face,
  size: Math.min(
    max,
    Math.floor((MEASURE / naturalWidth(text, face)) * 10) / 10,
  ),
});

const pack = (names: string[], limit: number) =>
  names.reduce<string[][]>((lines, name) => {
    const current = lines.at(-1);
    if (
      current &&
      current.length < MAX_NAMES_PER_LINE &&
      [...current, name].join(SEPARATOR).length <= limit
    ) {
      current.push(name);
      return lines;
    }
    lines.push([name]);
    return lines;
  }, []);

const setLines = (names: string[], limit: number) => {
  let cycle = 0;
  return pack(names, limit).map((group) => {
    const text = group.join(SEPARATOR);
    if (text.length <= 10) return fit(text, 'archivoWide');
    if (text.length > 24) return fit(text, 'sixCaps');
    const face = CYCLE[cycle % CYCLE.length] ?? 'anton';
    cycle += 1;
    return fit(text, face);
  });
};

const fits = ({ masthead, bar, lines, genres }: FlyerLayout) => {
  const height =
    HEADING +
    masthead.size * LINE_HEIGHT +
    (bar ? bar.size * BAR_LINE_HEIGHT + BAR_PADDING : 0) +
    lines.reduce((sum, line) => sum + line.size * LINE_HEIGHT, 0) +
    (genres ? genres.size * GENRES_LINE_HEIGHT : 0) +
    PILL;
  const items = 3 + (bar ? 1 : 0) + (genres ? 1 : 0) + lines.length;
  return height + (items - 1) * MIN_GAP <= COLUMN;
};

/**
 * WWW-4 round 3 type-fitting rule: #1 is the masthead, #2 sits in the
 * reversed bar, the rest pack in rank order into lines of at most `limit`
 * characters and three names, and every line is sized to fill the measure.
 */
export const layoutFlyer = (
  artists: string[],
  genreList: string[],
): FlyerLayout => {
  const [first = '', second, ...rest] = artists;
  const longest = rest.join(SEPARATOR).length;
  let limit = 10;
  let layout: FlyerLayout = {
    masthead: fit(first, 'anton', MASTHEAD_MAX),
    bar: second ? fit(second, 'archivoWide', BAR_MAX) : null,
    lines: setLines(rest, limit),
    genres: genreList.length
      ? fit(genreList.join(SEPARATOR), 'archivoHeavy', GENRES_MAX)
      : null,
  };
  while (!fits(layout) && limit < longest) {
    limit += 1;
    layout = { ...layout, lines: setLines(rest, limit) };
  }
  while (!fits(layout) && layout.masthead.size > MASTHEAD_MIN) {
    layout = {
      ...layout,
      masthead: {
        ...layout.masthead,
        size: Math.max(MASTHEAD_MIN, layout.masthead.size - 4),
      },
    };
  }
  return layout;
};
