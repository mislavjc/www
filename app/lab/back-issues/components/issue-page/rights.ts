import type { Issue } from '../../lib/data';
import type { Tier } from '../../lib/model';

/** The rights line under the issue's actions: what it is, and why. */
export const rightsLine = (issue: Issue, tier: Tier) => {
  switch (tier) {
    case 'A':
      return {
        label: 'Public domain',
        note:
          'US publication 1930 or earlier · PD since 1 Jan ' + (issue.y + 96),
      };
    case 'B':
      return {
        label: 'Probably public domain',
        note: 'Not renewed · covers and contents here, pages on archive.org',
      };
    case 'C':
      return {
        label: 'In copyright',
        note: 'A contribution was renewed · covers and contents here, pages on archive.org',
      };
    default:
      return {
        label: 'In copyright',
        note: 'Covers and contents here · the reader is for public-domain issues only',
      };
  }
};
