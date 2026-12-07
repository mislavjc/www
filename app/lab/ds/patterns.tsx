import Image from 'next/image';

type Spine = { label: string; y: number; c: string };
type Cover = {
  id: string;
  label: string;
  y: number;
  src: string;
  width: number;
  height: number;
  color: string;
};

const heightOf = (index: number) => 90 + ((index * 37) % 11);

export const Shelf = ({ spines }: { spines: Spine[] }) => (
  <figure className="flex flex-col gap-4">
    <div className="ds-label flex items-baseline justify-between gap-4 px-(--ds-gutter)">
      <span>Weird Tales</span>
      <span className="ds-num text-(--ds-muted)">
        1923–1954 · {spines.length} issues
      </span>
    </div>
    <div
      aria-hidden
      className="flex h-[min(56vh,520px)] min-h-72 items-end overflow-hidden px-(--ds-gutter)"
    >
      {spines.map((spine, index) => (
        <span
          key={spine.label}
          className="min-w-0 flex-1 rounded-t-(--ds-radius-object) shadow-(--ds-edge-spine) transition-transform duration-(--ds-duration-press) ease-(--ds-ease-enter) hover:-translate-y-3 motion-reduce:transition-none"
          style={{ height: heightOf(index) + '%', background: spine.c }}
        />
      ))}
    </div>
    <figcaption className="ds-label px-(--ds-gutter) text-(--ds-muted)">
      Run shelf · Back Issues
    </figcaption>
  </figure>
);

export const Letterbox = ({ covers }: { covers: Cover[] }) => (
  <figure className="flex flex-col gap-4">
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 px-(--ds-gutter) md:grid-cols-4 md:gap-x-6 md:gap-y-12">
      {covers.map((cover) => (
        <li key={cover.id} className="group flex flex-col gap-3">
          <div className="relative aspect-[4/5] rounded-(--ds-radius-card) bg-(--ds-surface)">
            <div className="absolute inset-[10%_12%] flex items-center justify-center">
              <Image
                src={cover.src}
                alt={'Weird Tales, ' + cover.label}
                width={cover.width}
                height={cover.height}
                sizes="(min-width: 768px) 22vw, 44vw"
                className="ds-img h-auto max-h-full w-auto max-w-full rounded-(--ds-radius-object) shadow-(--ds-shadow-lift) transition-transform duration-(--ds-duration-press) ease-(--ds-ease-enter) group-hover:-translate-y-1.5 motion-reduce:transition-none"
                style={{ background: cover.color }}
              />
            </div>
          </div>
          <div className="ds-label flex justify-between gap-4">
            <span className="truncate">Weird Tales</span>
            <span className="ds-num text-(--ds-muted)">{cover.y}</span>
          </div>
        </li>
      ))}
    </ul>
    <figcaption className="ds-label px-(--ds-gutter) text-(--ds-muted)">
      Letterbox wall, one cover a year · Back Issues
    </figcaption>
  </figure>
);

const swap = {
  number: '01',
  place: 'Полтава, Ukraine',
  item: 'Mercedes S 500 Long',
  price: '498 134.81 грн.',
  ask: 'Hardwood firewood',
  askLine: 'Will consider a swap for hardwood firewood!',
  askOrig: 'Розгляну обмін на дрова твердих порід!',
  platform: 'OLX.ua',
  url: 'https://www.olx.ua/d/uk/obyavlenie/mercedes-s-500-w-221-long-IDZR0kJ.html',
};

const AdLink = () => (
  <a
    href={swap.url}
    target="_blank"
    rel="noreferrer noopener"
    className="ds-label ds-link -my-3.5 self-start py-3.5"
  >
    {swap.platform} ↗
  </a>
);

export const PunchCard = () => (
  <figure className="flex flex-col gap-4">
    <article className="grid gap-6 px-(--ds-gutter) lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center lg:gap-16">
      <div className="flex aspect-[4/3] items-end rounded-(--ds-radius-panel) bg-(--ds-surface) p-4 lg:aspect-auto lg:h-[min(72dvh,720px)]">
        <span className="ds-label text-(--ds-muted)">
          The ad is gone. So is the photo.
        </span>
      </div>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <p className="ds-label">
            {swap.number} · {swap.place}
          </p>
          <p className="ds-title text-(--ds-faint)">{swap.item}</p>
          <p className="ds-num text-(--ds-muted)">{swap.price}</p>
        </div>
        <div className="flex flex-col gap-3">
          <p className="ds-label">Will swap for</p>
          <p className="ds-display">{swap.ask}</p>
          <p className="flex max-w-[34em] flex-col gap-1">
            <span className="ds-body text-(--ds-muted)">{swap.askLine}</span>
            <span className="ds-body text-(--ds-muted)" lang="uk">
              {swap.askOrig}
            </span>
          </p>
          <AdLink />
        </div>
      </div>
    </article>
    <figcaption className="ds-label px-(--ds-gutter) text-(--ds-muted)">
      Punch card · Will Swap For
    </figcaption>
  </figure>
);

export const Classified = () => (
  <figure className="flex flex-col gap-4 px-(--ds-gutter)">
    <article className="w-full max-w-[760px] border-y border-(--ds-ink)">
      <header className="ds-label flex justify-between border-b border-(--ds-ink) py-2">
        <span>No. {swap.number} · Swaps</span>
        <span>Ukraine</span>
      </header>
      <div className="flow-root py-4">
        <div className="float-left mt-1 mr-4 mb-2 flex aspect-[4/3] w-[44%] items-end rounded-(--ds-radius-card) bg-(--ds-surface) p-3">
          <span className="ds-label text-(--ds-muted)">Photo gone</span>
        </div>
        <p className="ds-body hyphens-auto">
          <span className="font-(--ds-strong) uppercase">{swap.item}.</span>{' '}
          <span className="text-(--ds-muted)" lang="uk">
            “Mercedes S 500 W 221 Long”.
          </span>{' '}
          Полтава. <span className="ds-num">498 134.81 грн.</span>
        </p>
      </div>
      <div className="flex flex-col gap-2 border-t border-(--ds-ink) py-4">
        <p className="ds-label">In exchange for</p>
        <p className="ds-display uppercase">{swap.ask}</p>
      </div>
      <footer className="flex items-baseline justify-between border-t border-(--ds-ink) py-2">
        <span className="ds-label text-(--ds-muted)">Reply via</span>
        <AdLink />
      </footer>
    </article>
    <figcaption className="ds-label text-(--ds-muted)">
      Classified · Will Swap For, ?v=paper
    </figcaption>
  </figure>
);

export const Navigation = () => (
  <figure className="flex flex-col gap-4 px-(--ds-gutter)">
    <div className="flex flex-col gap-12">
      <div className="flex items-baseline justify-between gap-4 border-b-(length:--ds-hairline) border-(--ds-rule) pb-4">
        <span className="font-(--ds-strong) tracking-[-0.025em]">
          Will Swap For
        </span>
        <nav aria-label="Direction" className="ds-label flex gap-4">
          <a href="#components" aria-current="page" className="ds-link">
            Punch
          </a>
          <a href="#components" className="ds-link text-(--ds-muted)">
            Paper
          </a>
          <a href="#components" className="ds-link text-(--ds-muted)">
            Photo
          </a>
        </nav>
      </div>
      <div className="ds-label flex items-baseline justify-between gap-4">
        <span className="flex gap-4">
          <a href="#components" className="ds-link">
            Prev
          </a>
          <a href="#components" className="ds-link">
            Next
          </a>
        </span>
        <span className="ds-num">
          1923 <span className="text-(--ds-muted)">[</span>1924
          <span className="text-(--ds-muted)">]</span> 1954
        </span>
        <a href="#components" className="ds-link">
          All titles
        </a>
      </div>
    </div>
    <figcaption className="ds-label text-(--ds-muted)">
      Text navigation, labels, underline marks the current page
    </figcaption>
  </figure>
);
