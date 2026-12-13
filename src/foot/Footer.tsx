// The footer, WWW-45's FS3: F's one line (the address and the socials, Zagreb's time, back to top) over a drift of the 54 visited
// countries' passport stamps, rising to the right and running off the bottom of the page. The time is Zagreb's, from
// the wall clock's source.
import { useEffect, useState } from 'react';
import { Button } from '@ui-sdk/react/button';
import { zagrebMs } from '../engine/zagreb';
import { Stamps } from './Stamps.tsx';
// oxlint-disable-next-line import/no-unassigned-import -- the stylesheet is a side-effect import
import './foot.css';

const MAIL = 'm@mislavjc.com';
const ELSEWHERE = [
  { name: 'GitHub', href: 'https://github.com/mislavjc' },
  { name: 'X', href: 'https://x.com/mislavjc' },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/in/mislavjc' },
  { name: 'Instagram', href: 'https://instagram.com/mislavjc' },
];
const read = () => {
  const d = new Date(zagrebMs());
  return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
};
function useZagrebTime() {
  const [t, setT] = useState(read);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      setT(read());
      id = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    };
    id = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    return () => clearTimeout(id);
  }, []);
  return t;
}

export function Footer() {
  const t = useZagrebTime();
  return (
    <div className="ft">
      <div className="ft-line">
        <span className="ft-clip">
          <span className="ft-links">
            <span className="ft-i">
              <a className="w" href={'mailto:' + MAIL}>
                {MAIL}
              </a>
            </span>
            {ELSEWHERE.map((e) => (
              <span key={e.name} className="ft-i">
                <a className="w" href={e.href} target="_blank" rel="noreferrer">
                  {e.name}
                </a>
              </span>
            ))}
          </span>
        </span>
        <span className="ft-clip">
          <span className="ft-end">
            <span className="ft-i ft-when">
              <time className="ft-time" dateTime={t}>
                {t}
              </time>{' '}
              <span className="ft-long">in </span>Zagreb
            </span>
            <span className="ft-i">
              <a className="w" href="/notes">
                Notes
              </a>
            </span>
            <Button className="ft-i ft-top" render={<a href="#top" aria-label="Back to top" />}>
              <span className="ft-long">Back to top</span>
              <span className="ft-short">Top</span>
            </Button>
          </span>
        </span>
      </div>
      <Stamps />
    </div>
  );
}
