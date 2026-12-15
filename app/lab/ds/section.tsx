export const Section = ({
  id,
  number,
  title,
  note,
  children,
}: {
  id: string;
  number: string;
  title: string;
  note?: string;
  children: React.ReactNode;
}) => (
  <section
    id={id}
    aria-labelledby={id + '-title'}
    className="mt-24 scroll-mt-8 border-t-(length:--ds-hairline) border-(--ds-rule) px-(--ds-gutter) pt-4 md:mt-32"
  >
    <div className="ds-label flex justify-between gap-4">
      <span className="text-(--ds-muted)">{number}</span>
      <h2 id={id + '-title'}>{title}</h2>
    </div>
    {note ? (
      <p className="ds-body ds-measure mt-8 text-(--ds-muted)">{note}</p>
    ) : null}
    <div className="mt-12 md:mt-16">{children}</div>
  </section>
);

export const Spec = ({ rows }: { rows: [string, string][] }) => (
  <dl className="ds-label grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
    {rows.map(([term, value]) => (
      <div key={term} className="contents">
        <dt className="text-(--ds-muted)">{term}</dt>
        <dd className="normal-case tracking-normal">{value}</dd>
      </div>
    ))}
  </dl>
);
