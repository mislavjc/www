const SIZES = [
  {
    token: '--t-1',
    className: 'sw-t1',
    use: 'Labels, numbers, navigation. Mono only.',
  },
  {
    token: '--t-2',
    className: 'sw-t2',
    use: 'Body, verbatim originals, translations.',
  },
  {
    token: '--t-3',
    className: 'sw-t3',
    use: 'What is offered. Fluid, 24 to 40px.',
  },
  {
    token: '--t-4',
    className: 'sw-t4',
    use: 'What is wanted. Fluid, 48 to 128px.',
  },
];

const GREYS = [
  { token: '--ink', use: 'The ask, actions' },
  { token: '--mid', use: 'Labels, translations' },
  { token: '--faint', use: 'The offer, originals' },
  { token: '--surface', use: 'Photo ground, hairlines' },
];

const SPACE = [1, 2, 3, 4, 6, 8, 12, 16, 24];

export function Specimen() {
  return (
    <div className="sw-specimen">
      <section>
        <p className="sw-label">Type · Geist for words, Geist Mono for marks</p>
        {SIZES.map(({ token, className, use }) => (
          <div key={token}>
            <p className="sw-label">
              {token} · {use}
            </p>
            <p className={className}>Hardwood firewood</p>
          </div>
        ))}
      </section>
      <section>
        <p className="sw-label">Weights · 400 and 500, nothing else</p>
        <div className="sw-specimen-row sw-t3">
          <span>Regular 400</span>
          <span className="sw-medium">Medium 500</span>
        </div>
      </section>
      <section>
        <p className="sw-label">Greys</p>
        <div className="sw-specimen-row">
          {GREYS.map(({ token, use }) => (
            <div key={token} className="sw-swatch">
              <i style={{ background: `var(${token})` }} />
              <span className="sw-label sw-ink">{token}</span>
              <span className="sw-label">{use}</span>
            </div>
          ))}
        </div>
      </section>
      <section>
        <p className="sw-label">Space · 4px steps</p>
        {SPACE.map((step) => (
          <div key={step} className="sw-space">
            <span className="sw-label">
              --sp-{step} · {step * 4}px
            </span>
            <i style={{ width: `var(--sp-${step})` }} />
          </div>
        ))}
      </section>
      <section>
        <p className="sw-label">Radii · --r-1 12px, --r-2 24px</p>
        <div className="sw-specimen-row">
          <i className="sw-photo sw-specimen-r1" />
          <i className="sw-photo sw-specimen-r2" />
        </div>
      </section>
      <section>
        <p className="sw-label">Motion</p>
        <p className="sw-t2 sw-mid">
          Swipe: the track follows the finger; release projects 0.2s of velocity
          and a spring (visualDuration 0.42, bounce 0) inherits it. The ask
          waits a 650ms beat behind a mask, then rises on a spring (0.5, bounce
          0); a tap, Space or a repeat visit skips the wait, and arrow keys are
          instant. Wall to card: the photo is a shared element (spring 0.45).
          Press: scale 0.97 over 150ms. Fades: 200ms, ease-out
          cubic-bezier(0.23, 1, 0.32, 1). Reduced motion keeps the fades and
          drops all travel.
        </p>
      </section>
    </div>
  );
}
