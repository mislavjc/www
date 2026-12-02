import { gear } from 'lib/v2/music/gear';

import { Barcode } from './barcode';
import { Fit } from './fit';
import { Serration } from './serration';

import s from './music.module.css';

const byMonth = (acquired: string) => {
  const [month = '0', year = '0'] = acquired.split('/');
  return Number(year) * 100 + Number(month);
};

export const Receipt = () => {
  const ordered = gear.toSorted(
    (a, b) => byMonth(a.acquired) - byMonth(b.acquired),
  );
  const first = ordered[0]?.acquired ?? '';
  const latest = ordered.at(-1)?.acquired ?? '';
  const cameras = gear.filter((item) => item.type === 'camera').length;
  const lenses = gear.filter((item) => item.type === 'lens').length;
  const code = `${first.replace('/', '')} ${latest.replace('/', '')} ${String(gear.length).padStart(4, '0')}`;

  return (
    <Fit width={300} height={560}>
      <div className={s.receipt}>
        <p className={s.receiptName}>MISLAV JOVANIC</p>
        <p className={s.receiptCenter}>mislavjc.com</p>
        <p className={s.receiptTitle}>RECEIPT · ISSUED TO SELF</p>
        <hr className={s.receiptRule} />
        <p className={s.receiptRow}>
          <span>ACQ. ITEM</span>
          <span>TYPE</span>
        </p>
        <hr className={s.receiptRule} />
        <ul className={s.receiptItems}>
          {gear.map((item) => (
            <li key={item.name}>
              <span className={s.receiptDate}>{item.acquired}</span>
              <span className={s.receiptItem}>{item.name}</span>
              <span className={s.receiptType}>{item.type}</span>
            </li>
          ))}
        </ul>
        <hr className={s.receiptRule} />
        <p className={s.receiptRow}>
          <span>CAMERAS</span>
          <span>{cameras}</span>
        </p>
        <p className={s.receiptRow}>
          <span>LENSES</span>
          <span>{lenses}</span>
        </p>
        <p className={s.receiptTotal}>
          <span>ITEMS</span>
          <span>{gear.length}</span>
        </p>
        <hr className={s.receiptRule} />
        <p className={s.receiptRow}>
          <span>FIRST</span>
          <span>{first}</span>
        </p>
        <p className={s.receiptRow}>
          <span>LATEST</span>
          <span>{latest}</span>
        </p>
        <hr className={s.receiptRule} />
        <p className={s.receiptCenter}>NO RETURNS · ALL IN USE</p>
        <div className={s.receiptBarcode}>
          <Barcode seed={code} width={150} height={30} color="#2E2D33" />
        </div>
        <p className={s.receiptCode}>{code}</p>
        <div className={s.receiptFade} aria-hidden />
        <div className={s.receiptRollEnd} aria-hidden />
        <div className={s.receiptCurl} aria-hidden />
        <div className={s.receiptCrease} style={{ top: 186 }} aria-hidden />
        <div className={s.receiptCrease} style={{ top: 372 }} aria-hidden />
        <div className={s.receiptSpeckle} aria-hidden />
        <Serration edge="top" width={300} step={6} depth={5} />
        <Serration edge="bottom" width={300} step={6} depth={5} />
      </div>
    </Fit>
  );
};
