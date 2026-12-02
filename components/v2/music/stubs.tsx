import type { CSSProperties } from 'react';

import { cn } from 'lib/utils';
import type { Stub, StubSpec } from 'lib/v2/music/stubs';

import { Barcode, QrCode } from './barcode';
import { Fit } from './fit';
import { Serration } from './serration';

import s from './music.module.css';

type Spec<F extends StubSpec['format']> = Extract<StubSpec, { format: F }>;
type FormatProps<F extends StubSpec['format']> = { stub: Stub; spec: Spec<F> };

const WRISTBAND_INK = { orange: '#1A0C04', green: '#06210F', white: '#2F5FD0' };

const Wristband = ({ stub, spec }: FormatProps<'wristband'>) => {
  const ink = WRISTBAND_INK[spec.tone];
  return (
    <div className={cn(s.ticket, s.wristband, s[`tyvek-${spec.tone}`])}>
      <div className={s.tyvekFibre} aria-hidden />
      {spec.tone === 'white' ? (
        <>
          <div className={s.tyvekBand} style={{ top: 0 }} />
          <div className={s.tyvekBand} style={{ bottom: 0 }} />
        </>
      ) : null}
      <div className={s.tyvekTab} aria-hidden>
        {[-20, 20, -20, 20, -20, 20].map((angle, i) => (
          <span key={i} style={{ rotate: `${angle}deg` }} />
        ))}
      </div>
      <div className={s.tyvekBody} style={{ color: ink }}>
        <span className={s.tyvekArtist}>{spec.title ?? stub.artist}</span>
        <span className={s.tyvekDate}>
          {spec.dateLine}
          <br />
          {stub.city}
        </span>
        <span className={s.tyvekDay}>{spec.day}</span>
        <span className={s.tyvekCode}>
          <Barcode seed={spec.serial} width={52} height={16} color={ink} />
          <span>{spec.serial}</span>
        </span>
      </div>
      <div className={s.tyvekLiner} aria-hidden />
    </div>
  );
};

const Holo = ({ stub, spec }: FormatProps<'holo'>) => {
  const city = stub.city.toUpperCase();
  return (
    <div className={cn(s.ticket, s.holo)}>
      <div
        className={s.guillocheHolo}
        style={{ backgroundColor: spec.tint }}
        aria-hidden
      />
      {spec.kinegram ? (
        <div className={s.kinegram} aria-hidden />
      ) : (
        <div className={s.holoStrip} aria-hidden>
          <span>GENUINE · GENUINE · GENUINE · GENUINE</span>
        </div>
      )}
      <div className={s.holoBody}>
        <div className={s.spread}>
          <span className={s.holoHeader}>{spec.header}</span>
          <span className={s.mono9}>{stub.date}</span>
        </div>
        <span
          className={s.holoTitle}
          style={spec.kinegram ? { paddingRight: 56 } : undefined}
        >
          {spec.title}
        </span>
        <span className={s.microtext} aria-hidden>
          {`VALID ONE DAY ONLY · ${city} · `.repeat(6)}
        </span>
        <div className={cn(s.spread, s.alignEnd)}>
          <span className={s.mono9}>{city} · GA</span>
          <span className={s.redSerial}>{spec.serial}</span>
        </div>
      </div>
    </div>
  );
};

const RFID_ANTENNA = {
  grey: { stroke: '#14141412', width: 0.7 },
  clear: { stroke: '#B8763AD9', width: 1.2 },
  black: { stroke: '#EDEDED12', width: 0.7 },
};

const Rfid = ({ spec }: FormatProps<'rfid'>) => {
  const portrait = spec.variant === 'black';
  const [w, h] = portrait ? [152, 240] : [240, 152];
  const antenna = RFID_ANTENNA[spec.variant];
  return (
    <div className={cn(s.ticket, s.rfid, s[`rfid-${spec.variant}`])}>
      <svg className={s.layer} width={w} height={h} aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <rect
            key={i}
            x={14 + i * 4}
            y={14 + i * 4}
            width={w - 28 - i * 8}
            height={h - 28 - i * 8}
            rx={10 - i}
            fill="none"
            stroke={antenna.stroke}
            strokeWidth={antenna.width}
          />
        ))}
      </svg>
      <div className={s.rfidChip} aria-hidden />
      <div className={s.rfidSheen} aria-hidden />
      <div className={s.rfidSlot} aria-hidden />
      <div className={s.rfidTop}>
        <span className={s.rfidHeader}>{spec.header}</span>
        <span className={s.mono9}>))) NFC</span>
      </div>
      <span className={s.rfidTitle}>{spec.title}</span>
      <div className={cn(s.spread, s.alignEnd, s.relative)}>
        <span className={s.mono8}>
          {spec.place}
          <br />
          {spec.uid}
        </span>
        <span className={s.rfidHolo} aria-hidden />
      </div>
    </div>
  );
};

const DotMatrix = ({ spec }: FormatProps<'dotmatrix'>) => {
  const shift: CSSProperties | undefined = spec.offRegister
    ? { translate: '3px -2px' }
    : undefined;
  return (
    <div
      className={cn(s.ticket, s.dotmatrix)}
      style={{ '--band': spec.band } as CSSProperties}
    >
      <span className={s.dotHeader}>{spec.header}</span>
      <div className={s.tractor} aria-hidden>
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
      <div className={s.dotMain} style={shift}>
        <div className={s.spread}>
          <span>EVENT CODE</span>
          <span>{spec.code}</span>
        </div>
        <div className={s.column}>
          <span className={s.dotTitle}>{spec.title}</span>
          <span className={s.dotLine}>{spec.dateLine}</span>
          <span className={s.dotLine}>{spec.placeLine}</span>
        </div>
        <div className={s.spread}>
          <span>SEC GA ROW -- SEAT --</span>
          <span>ADM 1</span>
        </div>
      </div>
      <div className={s.perforation} aria-hidden />
      <div className={s.dotStub} style={shift}>
        <span>{spec.stubTitle ?? spec.title}</span>
        <span>{spec.stubDate}</span>
        <span>GA</span>
        <span>{spec.code}</span>
      </div>
    </div>
  );
};

const PrintAtHome = ({ stub, spec }: FormatProps<'print'>) => (
  <div
    className={cn(s.ticket, s.print)}
    style={{ height: spec.short ? 120 : 180 }}
  >
    <div className={s.printHead}>
      <span className={s.printHeader}>{spec.header}</span>
      <span className={s.mono9}>{spec.page}</span>
    </div>
    <div className={s.printBody}>
      <div className={s.printInfo}>
        <span className={s.printArtist}>{stub.artist}</span>
        <span className={s.mono10}>
          {spec.dateLine}
          <br />
          {spec.placeLine}
        </span>
        <Barcode seed={spec.number} width={150} height={26} color="#1C1C1C" />
        <span className={s.mono8}>{spec.number}</span>
      </div>
      <QrCode seed={spec.number} color="#1C1C1C" />
    </div>
    {spec.footer ? (
      <>
        <div className={s.printFold} aria-hidden />
        <span className={s.printFooter}>{spec.footer}</span>
      </>
    ) : (
      <div className={s.printPocketShade} aria-hidden />
    )}
    <div className={s.printCrease} style={{ left: spec.crease }} aria-hidden />
    {spec.crumpled ? <div className={s.printCrumple} aria-hidden /> : null}
    <div className={s.tonerSpeckle} aria-hidden />
  </div>
);

const Fiscal = ({ stub, spec }: FormatProps<'fiscal'>) => (
  <div className={cn(s.ticket, s.fiscal)}>
    <div className={s.guillocheFiscal} aria-hidden />
    <div className={s.fiscalMain}>
      <div className={s.spread}>
        <span className={s.mono9strong}>{spec.header}</span>
        <span className={s.mono9strong}>INTERO</span>
      </div>
      <div className={s.column} style={{ gap: 2 }}>
        <span className={s.fiscalArtist}>{stub.artist}</span>
        <span className={s.fiscalLines}>
          {spec.lines[0]}
          <br />
          {spec.lines[1]}
        </span>
      </div>
      <div className={cn(s.column, s.fiscalSeal)}>
        <span>{spec.seal[0]}</span>
        <span>{spec.seal[1]}</span>
      </div>
      <div className={s.fiscalFade} aria-hidden />
    </div>
    <div className={s.perforation} aria-hidden />
    <div className={s.fiscalMatrice}>
      <span className={s.siae} aria-hidden />
      <span className={s.mono8center}>{spec.matrice}</span>
    </div>
  </div>
);

const Roll = ({ stub, spec }: FormatProps<'roll'>) => (
  <div className={cn(s.ticket, s.roll)}>
    <span className={s.rollHeader}>TITOLO DI ACCESSO</span>
    <span className={s.rollArtist}>{stub.artist}</span>
    <span className={s.rollLines}>{spec.lines}</span>
    <span className={s.rollRule} aria-hidden />
    <span className={s.rollSeal}>{spec.seal}</span>
    <Barcode seed={spec.seal} width={110} height={22} color="#2A2A2A" />
    <Serration edge="top" width={150} step={10} depth={4} />
    <div className={s.rollFade} aria-hidden />
    <Serration edge="bottom" width={150} step={10} depth={4} />
  </div>
);

const Manila = ({ stub, spec }: FormatProps<'manila'>) => (
  <div className={cn(s.ticket, s.manila)}>
    <div className={s.manilaFibre} aria-hidden />
    <div className={s.paidRing} aria-hidden>
      <span>{spec.stamp}</span>
    </div>
    <span className={s.manilaHeader}>{spec.header}</span>
    <span className={s.manilaTitle}>{stub.artist}</span>
    <div className={cn(s.spread, s.alignEnd, s.relative)}>
      <span className={s.manilaAdmit}>ADMIT ONE</span>
      <span className={s.manilaNumber}>#{Number(stub.number)}</span>
    </div>
    <div className={s.manilaDry} aria-hidden />
    <div className={s.manilaHole} aria-hidden />
  </div>
);

const size = (spec: StubSpec): [number, number] => {
  switch (spec.format) {
    case 'wristband':
      return [520, 46];
    case 'holo':
      return [320, 130];
    case 'rfid':
      return spec.variant === 'black' ? [152, 240] : [240, 152];
    case 'dotmatrix':
      return [400, 150];
    case 'print':
      return [380, spec.short ? 120 : 180];
    case 'fiscal':
      return [380, 150];
    case 'roll':
      return [150, 232];
    case 'manila':
      return [260, 120];
  }
};

const Ticket = ({ stub }: { stub: Stub }) => {
  const { spec } = stub;
  switch (spec.format) {
    case 'wristband':
      return <Wristband stub={stub} spec={spec} />;
    case 'holo':
      return <Holo stub={stub} spec={spec} />;
    case 'rfid':
      return <Rfid stub={stub} spec={spec} />;
    case 'dotmatrix':
      return <DotMatrix stub={stub} spec={spec} />;
    case 'print':
      return <PrintAtHome stub={stub} spec={spec} />;
    case 'fiscal':
      return <Fiscal stub={stub} spec={spec} />;
    case 'roll':
      return <Roll stub={stub} spec={spec} />;
    case 'manila':
      return <Manila stub={stub} spec={spec} />;
  }
};

export const Stubs = ({ stubs }: { stubs: Stub[] }) => (
  <ol className={s.stubs}>
    {stubs.map((stub) => {
      const [width, height] = size(stub.spec);
      return (
        <li
          key={stub.number}
          className={s.stub}
          style={{ minWidth: `min(100%, ${width}px)` }}
        >
          <Fit width={width} height={height}>
            <Ticket stub={stub} />
          </Fit>
          <p className={s.stubCaption}>
            <span className={s.stubNumber}>{stub.number}</span>
            {stub.date} · {stub.artist} · {stub.city}
          </p>
        </li>
      );
    })}
  </ol>
);
