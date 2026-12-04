import type { CSSProperties } from 'react';

import { atlasUrl } from './atlas-files';
import { ATLAS, type Run } from './data';

/** The atlas atlasStyle uses for covers this tall: 2x past 100px. */
export const atlasFor = (run: Run, height: number) =>
  atlasUrl(run.slug, height > 100 ? 2 : 1);

/**
 * Background style that shows one cover from a run's sprite atlas at the given
 * height. sliceX (0..1) picks which vertical slice of the cover a narrow box
 * shows, so a 6px spine can show the left edge or the middle of the cover.
 */
export const atlasStyle = (
  run: Run,
  index: number,
  height: number,
  width = (height * ATLAS.cellW) / ATLAS.cellH,
  sliceX = 0,
): CSSProperties => {
  const scale = height / ATLAS.cellH;
  const col = index % ATLAS.cols;
  const row = Math.floor(index / ATLAS.cols);
  const cellW = ATLAS.cellW * scale;
  const offset = Math.max(0, Math.min(cellW - width, cellW * sliceX));
  return {
    backgroundImage: 'url(' + atlasFor(run, height) + ')',
    backgroundSize: ATLAS.cols * cellW + 'px auto',
    backgroundPosition:
      -(col * cellW + offset) + 'px ' + -(row * height) + 'px',
    backgroundColor: run.issues[index]?.s,
    backgroundRepeat: 'no-repeat',
  };
};

/**
 * One cover's cell of the run's 2x atlas, stretched to fill its box: the
 * stand-in a full cover image loads over, already on screen in the strips.
 */
export const atlasCell = (run: Run, index: number): CSSProperties => {
  const rows = atlasRows(run);
  return {
    backgroundColor: run.issues[index]?.c,
    backgroundImage: 'url(' + atlasUrl(run.slug, 2) + ')',
    backgroundSize: ATLAS.cols * 100 + '% ' + rows * 100 + '%',
    backgroundPosition:
      ((index % ATLAS.cols) / (ATLAS.cols - 1)) * 100 +
      '% ' +
      (rows > 1 ? (Math.floor(index / ATLAS.cols) / (rows - 1)) * 100 : 0) +
      '%',
  };
};

export const atlasUV = (index: number, rows: number) => {
  const col = index % ATLAS.cols;
  const row = Math.floor(index / ATLAS.cols);
  return {
    u: col / ATLAS.cols,
    v: 1 - (row + 1) / rows,
    w: 1 / ATLAS.cols,
    h: 1 / rows,
  };
};

export const atlasRows = (run: Run) =>
  Math.ceil(run.issues.length / ATLAS.cols);
