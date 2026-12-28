import { Toolbar, ToolbarButton } from '@ui-sdk/react/toolbar';
import { useLayoutEffect, useRef } from 'react';
import { PHOTO } from '../binder3d/photos';
import { nav, useHere, usePlace } from '../nav';
import { SPREAD_COUNT } from '../passport40/spreads';
import { useRoom } from '../store';
import { Icon } from '../ui/Icon';
import { ui2d } from '../world/client';
import { keyHint, pickRecord, prompts, runPrompt } from './keys';
import { shows } from '../tickets/shows';
import { ShareTicket } from './ShareTicket';

const backLabel = {
  shelf: 'Desk',
  table: 'Desk',
  shows: 'Table',
  record: 'Shelf',
  photos: 'Table',
  passport: 'Table',
  print: 'Photos',
};

export function PhoneBar({ live }: { live: boolean }) {
  const place = usePlace();
  const here = useHere();
  const { targets, hover, spread, bspread, turning } = useRoom((state) => state);
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = bar.current!;
    const resize = new ResizeObserver(() => {
      ui2d.bottom = el.offsetHeight + 8;
    });
    resize.observe(el, { box: 'border-box' });
    return () => {
      resize.disconnect();
      ui2d.bottom = 64;
    };
  }, []);
  if (place.at === 'screen') return null;
  const list = prompts(place);
  const shelf = place.at === 'shelf';
  const browsing = place.at === 'desk' || place.at === 'table';
  const loading = place.at !== 'desk' && (!live || here.at !== place.at);
  const book = place.at === 'passport' || place.at === 'photos';
  const page = place.at === 'passport' ? spread : bspread;
  const total = place.at === 'passport' ? SPREAD_COUNT : 8;
  const name =
    place.at === 'passport'
      ? 'page'
      : place.at === 'photos'
        ? 'sleeve'
        : place.at === 'print'
          ? 'print'
          : place.at === 'shows'
            ? 'ticket'
            : 'record';
  const record = targets.find((t) => t.id === (place.at === 'record' ? `rec${place.n}` : hover));
  const print = place.at === 'print' ? PHOTO(place.n) : null;
  const entries = list.filter((p) => p.kind === 'in');
  const open = entries[0];
  const step = (d: number) => {
    if (shelf) pickRecord(d);
    else {
      const action = list.find((p) => p.id === (d === 1 ? 'next' : 'prev'));
      if (action) runPrompt(action);
    }
  };
  return (
    <nav className="hb-wrap phone-hud" aria-label="Room" ref={bar} data-at={place.at}>
      <Toolbar className="phone-row" aria-label="Room controls" loop={false}>
        {place.at !== 'desk' && (
          <ToolbarButton
            className="phone-back"
            data-pid="up"
            onClick={() => (live ? nav.up() : nav.go({ at: 'desk' }))}
          >
            <Icon name="arrow-left" size={14} />
            {live ? backLabel[place.at] : 'Desk'}
          </ToolbarButton>
        )}
        {loading ? (
          <div className="phone-wait">
            <output>{live ? 'Moving…' : 'Loading room…'}</output>
            {browsing &&
              entries.map((p) => (
                <span key={p.id} className="phone-prompt" aria-hidden>
                  {p.label}
                </span>
              ))}
          </div>
        ) : browsing ? (
          entries.map((p) => (
            <ToolbarButton
              key={p.id}
              {...keyHint(p.key)}
              className="phone-prompt"
              data-pid={p.id}
              onClick={() => runPrompt(p)}
            >
              {p.label}
            </ToolbarButton>
          ))
        ) : (
          <>
            <ToolbarButton
              className="phone-step"
              disabled={book && page === 0}
              aria-label={
                book && page === 1 ? `Close ${place.at === 'passport' ? 'passport' : 'album'}` : `Previous ${name}`
              }
              onClick={() => step(-1)}
            >
              <Icon name="chevron-left" size={17} />
            </ToolbarButton>
            {shelf && open ? (
              <ToolbarButton data-pid={open.id} className="phone-detail phone-open" onClick={() => runPrompt(open)}>
                <b>Open record</b>
                <small>{open.label}</small>
              </ToolbarButton>
            ) : (
              <span className="phone-detail" aria-live="polite" aria-busy={turning || undefined}>
                {place.at === 'shows' ? (
                  <b>
                    Ticket {place.n} of {shows.length}
                  </b>
                ) : book ? (
                  <b>{page > 0 ? `${page} of ${total}` : 'Closed'}</b>
                ) : print ? (
                  <>
                    <b>{print.place?.split(',')[0] || 'Print ' + print.n}</b>
                    <small>
                      {print.n}/12 · {print.date}
                    </small>
                  </>
                ) : (
                  <>
                    <b>{record?.label}</b>
                    <small>{record?.sub}</small>
                  </>
                )}
              </span>
            )}
            <ToolbarButton
              className="phone-step"
              data-pid={shelf ? 'choose' : 'next'}
              disabled={book && page >= total}
              aria-label={`Next ${name}`}
              onClick={() => step(1)}
            >
              <Icon name="chevron-right" size={17} />
            </ToolbarButton>
            {place.at === 'shows' && <ShareTicket n={place.n} />}
          </>
        )}
      </Toolbar>
    </nav>
  );
}
