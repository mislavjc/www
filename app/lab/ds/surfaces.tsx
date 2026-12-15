import Image from 'next/image';

import { Spec } from './section';

type Cover = {
  id: string;
  label: string;
  src: string;
  width: number;
  height: number;
  color: string;
};

const Row = ({
  title,
  rows,
  children,
}: {
  title: string;
  rows: [string, string][];
  children: React.ReactNode;
}) => (
  <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] md:gap-12">
    <div className="flex flex-col gap-3">
      <h3 className="ds-label">{title}</h3>
      <Spec rows={rows} />
    </div>
    {children}
  </div>
);

export const Surfaces = ({ covers }: { covers: Cover[] }) => {
  const [lifted, floating, framed] = covers;
  return (
    <div className="flex flex-col gap-16 md:gap-24">
      <Row
        title="Rules"
        rows={[
          ['Hairline', '--ds-rule-line'],
          ['Emphasis', '--ds-rule-ink'],
          ['Width', '1px, 0.5px at 2x'],
        ]}
      >
        <div className="flex flex-col gap-12">
          <div className="border-t-(length:--ds-hairline) border-(--ds-rule) pt-3">
            <span className="ds-label text-(--ds-muted)">
              Hairline separates sections and rows
            </span>
          </div>
          <div className="border-y border-(--ds-ink)">
            <div className="ds-label flex justify-between border-b border-(--ds-ink) py-2">
              <span>No. 01 · Swaps</span>
              <span>Ukraine</span>
            </div>
            <p className="ds-body py-4">
              Ink rules only frame printed matter, like the classified.
            </p>
          </div>
        </div>
      </Row>

      <Row
        title="Radius"
        rows={[
          ['Object', '2px, covers, spines'],
          ['Card', '12px, photo tiles'],
          ['Panel', '24px, hero photo, wells'],
        ]}
      >
        <div className="grid grid-cols-3 items-end gap-4 md:gap-6">
          {(['object', 'card', 'panel'] as const).map((name) => (
            <div key={name} className="flex flex-col gap-3">
              <div
                className="aspect-square bg-(--ds-surface)"
                style={{ borderRadius: 'var(--ds-radius-' + name + ')' }}
              />
              <span className="ds-label text-(--ds-muted)">{name}</span>
            </div>
          ))}
        </div>
      </Row>

      <Row
        title="Images"
        rows={[
          ['Class', '.ds-img'],
          ['Outline', '1px black 10%, inset'],
          ['Well', '--ds-surface behind'],
        ]}
      >
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
          <figure className="flex flex-col gap-3">
            <div className="relative aspect-[4/5] rounded-(--ds-radius-card) bg-(--ds-surface)">
              <div className="absolute inset-8 flex items-center justify-center">
                <Image
                  src={framed.src}
                  alt={'Weird Tales, ' + framed.label}
                  width={framed.width}
                  height={framed.height}
                  sizes="(min-width: 768px) 20vw, 40vw"
                  className="ds-img h-auto max-h-full w-auto max-w-full rounded-(--ds-radius-object)"
                  style={{ background: framed.color }}
                />
              </div>
            </div>
            <figcaption className="ds-label text-(--ds-muted)">
              Cover in a well
            </figcaption>
          </figure>
          <figure className="flex flex-col gap-3">
            <div className="flex aspect-[4/5] items-end rounded-(--ds-radius-card) bg-(--ds-surface) p-4">
              <span className="ds-label text-(--ds-muted)">
                The ad is gone. So is the photo.
              </span>
            </div>
            <figcaption className="ds-label text-(--ds-muted)">
              Missing photo
            </figcaption>
          </figure>
        </div>
      </Row>

      <Row
        title="Elevation"
        rows={[
          ['Lift', '--ds-shadow-lift, hover'],
          ['Float', '--ds-shadow-float, in flight'],
          ['Cards', 'flat, no shadow'],
        ]}
      >
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
          <figure className="group flex flex-col gap-3">
            <div className="relative aspect-[4/5] rounded-(--ds-radius-card) bg-(--ds-surface)">
              <div className="absolute inset-8 flex items-center justify-center">
                <Image
                  src={lifted.src}
                  alt={'Weird Tales, ' + lifted.label}
                  width={lifted.width}
                  height={lifted.height}
                  sizes="(min-width: 768px) 20vw, 40vw"
                  className="ds-img h-auto max-h-full w-auto max-w-full rounded-(--ds-radius-object) shadow-(--ds-shadow-lift) transition-transform duration-(--ds-duration-press) ease-(--ds-ease-enter) group-hover:-translate-y-1.5 motion-reduce:transition-none"
                  style={{ background: lifted.color }}
                />
              </div>
            </div>
            <figcaption className="ds-label text-(--ds-muted)">
              Lift, hover it
            </figcaption>
          </figure>
          <figure className="flex flex-col gap-3">
            <div className="relative aspect-[4/5] rounded-(--ds-radius-card) bg-(--ds-surface)">
              <div className="absolute inset-8 flex items-center justify-center">
                <Image
                  src={floating.src}
                  alt={'Weird Tales, ' + floating.label}
                  width={floating.width}
                  height={floating.height}
                  sizes="(min-width: 768px) 20vw, 40vw"
                  className="ds-img h-auto max-h-full w-auto max-w-full -translate-y-3 rounded-(--ds-radius-object) shadow-(--ds-shadow-float)"
                  style={{ background: floating.color }}
                />
              </div>
            </div>
            <figcaption className="ds-label text-(--ds-muted)">
              Float
            </figcaption>
          </figure>
        </div>
      </Row>
    </div>
  );
};
