import type { ReactNode } from 'react';

type SectionProps = {
  id: string;
  number: string;
  title: string;
  note?: ReactNode;
  children: ReactNode;
};

export const Section = ({
  id,
  number,
  title,
  note,
  children,
}: SectionProps) => (
  <section id={id} aria-labelledby={`${id}-title`} className="v2-section">
    <header className="v2-section-head">
      <span className="v2-label">{number}</span>
      <h2 id={`${id}-title`}>{title}</h2>
      {note ? <span className="v2-note v2-mute">{note}</span> : null}
    </header>
    {children}
  </section>
);
