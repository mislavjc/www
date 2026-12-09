import type { CSSProperties } from 'react';

import { atlasUrl } from './atlas-files';
import { ATLAS, type Run } from './data';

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

const atlasRows = (run: Run) => Math.ceil(run.issues.length / ATLAS.cols);
