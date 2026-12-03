import { Colour } from './colour';
import { Motion } from './motion';
import {
  Classified,
  Letterbox,
  Navigation,
  PunchCard,
  Shelf,
} from './patterns';
import { FontPrototype } from './proto-fonts/harness';
import sample from './sample.json';
import { Section } from './section';
import { Space } from './space';
import { Surfaces } from './surfaces';
import { TypeScale } from './type';

const contents = [
  ['type', 'Type'],
  ['colour', 'Colour'],
  ['surfaces', 'Surfaces'],
  ['space', 'Space'],
  ['motion', 'Motion'],
  ['components', 'Components'],
] as const;

const absent = [
  'Round outlined buttons',
  'Edge tick rulers',
  'Accent colours',
  'Gradients and glass',
  'Shadows on cards',
  'A fifth type size',
];

export default function DesignSystemPage() {
  return (
    <main className="pb-32">
      <header className="flex flex-col gap-16 px-(--ds-gutter) pt-6 md:gap-24 md:pt-12">
        <div className="ds-label flex items-baseline justify-between gap-4">
          <span>Lab design system</span>
          <nav aria-label="Sections" className="hidden gap-4 md:flex">
            {contents.map(([id, name]) => (
              <a key={id} href={'#' + id} className="ds-link -my-3.5 py-3.5">
                {name}
              </a>
            ))}
          </nav>
        </div>
        <div className="flex flex-col gap-6">
          <h1 className="ds-display">Four sizes, two faces, no accent.</h1>
          <p className="ds-body ds-measure text-(--ds-muted)">
            The shared system behind Back Issues and Will Swap For. White paper,
            Geist for words, Geist Mono for labels and numbers, colour only from
            the content. Tokens live in lib/lab/tokens.css and
            lib/lab/tokens.ts; rules live in DESIGN.md.
          </p>
        </div>
      </header>

      <Section
        id="type"
        number="01"
        title="Type"
        note="Every size on a lab page is one of these four. Display and title are fluid between their ends; body and label are fixed."
      >
        <TypeScale />
      </Section>

      <Section
        id="colour"
        number="02"
        title="Colour"
        note="One neutral ramp at chroma 0, written in OKLCH. Contrast is checked against the ground each colour is allowed on."
      >
        <Colour spines={sample.spines} />
      </Section>

      <Section
        id="surfaces"
        number="03"
        title="Surfaces"
        note="Flat by default. Rules separate, wells hold images, and only physical objects (covers, pages) cast a shadow."
      >
        <Surfaces covers={sample.covers.slice(5)} />
      </Section>

      <Section
        id="space"
        number="04"
        title="Space"
        note="A 4px grid with ten steps. Gaps grow with distance in meaning, never evenly."
      >
        <Space />
      </Section>

      <Section id="motion" number="05" title="Motion">
        <Motion />
      </Section>

      <section
        id="components"
        aria-labelledby="components-title"
        className="mt-24 scroll-mt-8 md:mt-32"
      >
        <div className="ds-label mx-(--ds-gutter) flex justify-between gap-4 border-t-(length:--ds-hairline) border-(--ds-rule) pt-4">
          <span className="text-(--ds-muted)">06</span>
          <h2 id="components-title">Components</h2>
        </div>
        <div className="mt-12 flex flex-col gap-24 md:mt-16 md:gap-32">
          <Shelf spines={sample.spines} />
          <Letterbox covers={sample.covers} />
          <PunchCard />
          <Classified />
          <Navigation />
        </div>
      </section>

      <Section id="absent" number="07" title="Not in this system">
        <ul className="ds-title flex flex-col gap-2 text-(--ds-faint)">
          {absent.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Section>
      <FontPrototype />
    </main>
  );
}
