import { getTopArtists } from 'lib/spotify';
import { cn } from 'lib/utils';
import { layoutFlyer } from 'lib/v2/music/flyer-layout';

import { Fit } from './fit';

import s from './music.module.css';

export const Flyer = async () => {
  const artists = await getTopArtists();
  const genres = [
    ...new Set(artists.flatMap((artist) => artist.genres.slice(0, 1))),
  ].slice(0, 4);
  const {
    masthead,
    bar,
    lines,
    genres: genreLine,
  } = layoutFlyer(
    artists.map((artist) => artist.name),
    genres,
  );

  return (
    <Fit width={592} height={840}>
      <div className={s.flyer}>
        <div className={s.flyerColumn}>
          <p className={s.flyerHeading}>Top artists · last 6 months</p>
          <p
            className={cn(s.flyerLine, s.flyerMasthead, s[masthead.face])}
            style={{ fontSize: masthead.size }}
          >
            {masthead.text}
          </p>
          {bar ? (
            <div className={s.flyerBar}>
              <p
                className={cn(s.flyerBarText, s[bar.face])}
                style={{ fontSize: bar.size }}
              >
                {bar.text}
              </p>
            </div>
          ) : null}
          {lines.map((line) => (
            <p
              key={line.text}
              className={cn(s.flyerLine, s.flyerStroke, s[line.face])}
              style={{ fontSize: line.size }}
            >
              {line.text}
            </p>
          ))}
          {genreLine ? (
            <p
              className={cn(s.flyerGenres, s[genreLine.face])}
              style={{ fontSize: genreLine.size }}
            >
              {genreLine.text}
            </p>
          ) : null}
          <p className={s.flyerPill}>Free entry · All ages</p>
        </div>
        <div className={s.flyerSpeckle} aria-hidden />
        <div className={s.flyerLidLeft} aria-hidden />
        <div className={s.flyerLidTop} aria-hidden />
        <div className={s.flyerCrease} aria-hidden />
      </div>
    </Fit>
  );
};
