import { Suspense } from 'react';

import { musicContent } from 'lib/site-content';
import { cn } from 'lib/utils';
import { stubs } from 'lib/v2/music/stubs';

import { Flyer } from './flyer';
import { musicFonts } from './fonts';
import { Receipt } from './receipt';
import { Stubs } from './stubs';

import s from './music.module.css';

export const Music = () => (
  <div className={cn(musicFonts, s.music)}>
    <div className={s.row}>
      <p className={s.caption}>{musicContent.intro}</p>
      <div className={s.flyerSlot}>
        <Suspense fallback={<div className={s.flyerFallback} />}>
          <Flyer />
        </Suspense>
      </div>
    </div>
    <div className={s.row}>
      <div className={s.caption}>
        <p className="v2-label">{musicContent.concertsHeading}</p>
        <p>{musicContent.concertsIntro}</p>
      </div>
      <Stubs stubs={stubs} />
    </div>
    <div className={s.row}>
      <p className={cn(s.caption, 'v2-label')}>Gear</p>
      <div className={s.receiptSlot}>
        <Receipt />
      </div>
    </div>
  </div>
);
