'use client';

import { useState } from 'react';

import { Cover } from './cover';
import {
  byKey,
  caption,
  type Face,
  issue,
  landscape,
  photos,
  src,
  words,
} from './data';

const Img = ({
  k,
  w,
  className = '',
}: {
  k: string;
  w: number;
  className?: string;
}) => {
  const [loaded, setLoaded] = useState(false);
  const s = src(k, w);
  return (
    <img
      className={'ph ' + className + (loaded ? ' in' : '')}
      src={s.src}
      srcSet={s.srcSet}
      sizes={s.sizes}
      loading="lazy"
      decoding="async"
      draggable={false}
      onLoad={() => setLoaded(true)}
      alt={`Photograph, ${byKey[k].place || 'no location'}, ${caption(k).when}`}
    />
  );
};

const Cap = ({
  k,
  right = false,
  light = false,
}: {
  k: string;
  right?: boolean;
  light?: boolean;
}) => {
  const c = caption(k);
  return (
    <div className={'cap' + (right ? ' r' : '') + (light ? ' light' : '')}>
      <b>{c.where}</b>
      <span>{c.when}</span>
      <span className="mute">{c.exif}</span>
    </div>
  );
};

export const FaceView = ({
  f,
  side,
  pw,
  n,
  live,
}: {
  f: Face;
  side: 'l' | 'r';
  pw: number;
  n: number;
  live: boolean;
}) => {
  const folio = <div className={'folio ' + side}>{n}</div>;
  switch (f.t) {
    case 'cover':
      return <Cover />;
    case 'intro':
      return (
        <div className="pg intro">
          <div className="row accent">
            <b>{issue.number}</b>
            <span>{issue.title}</span>
          </div>
          <p className="lede">{words.intro}</p>
          <div className="foot">
            <p className="small">{words.subjects}</p>
          </div>
          {folio}
        </div>
      );
    case 'bleed':
      return (
        <div className="pg bleed">
          {live ? <Img k={f.k} w={pw} /> : null}
          <div className={'bleedcap ' + side}>
            <Cap k={f.k} light />
          </div>
        </div>
      );
    case 'acrossL':
    case 'acrossR':
      return (
        <div className={'pg across ' + side}>
          {live ? <Img k={f.k} w={pw * 2} className="wide" /> : null}
          {f.t === 'acrossL' ? (
            <div className="bleedcap l">
              <Cap k={f.k} light />
            </div>
          ) : null}
        </div>
      );
    case 'framed': {
      const wide = landscape(f.k);
      return (
        <div className={'pg framed ' + side + (wide ? ' wide' : '')}>
          <div className="frame">
            {live ? <Img k={f.k} w={pw * 0.74} /> : null}
          </div>
          <Cap k={f.k} right={side === 'r' && !wide} />
          {folio}
        </div>
      );
    }
    case 'story':
      return (
        <div className="pg story">
          <div className="row accent">
            <b>Favourite shot</b>
          </div>
          <p className="big">{words.favourite}</p>
          <span />
          {folio}
        </div>
      );
    case 'contact':
      return (
        <div className="pg contact">
          <div className="row">
            <b className="accentc">{f.title}</b>
            <span className="mute">in shooting order</span>
          </div>
          <div className="sheet">
            {f.keys.map((k, i) => (
              <figure key={k} className={landscape(k) ? 'l' : 'p'}>
                <div className="th">
                  {live ? <Img k={k} w={pw * 0.2} /> : null}
                </div>
                <figcaption>
                  <b>{String(i + 1).padStart(2, '0')}</b>
                  <span>{(byKey[k].place || '—').split(',')[0]}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          {folio}
        </div>
      );
    case 'colophon':
      return (
        <div className="pg colophon">
          <div className="row accent">
            <b>Process notes</b>
          </div>
          <p className="lede">{words.process}</p>
          <div className="gear">
            {words.gear.map(([g, d]) => (
              <div key={g} className="li">
                <span>{g}</span>
                <span className="mute">{d}</span>
              </div>
            ))}
          </div>
          <div className="foot small">
            <span>
              {issue.number}. {photos.length} of 3,262 photographs.
            </span>
            <span>The rest: photography.mislavjc.com</span>
          </div>
          {folio}
        </div>
      );
  }
};
