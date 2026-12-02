import data from '../../data/runs.json';
import { issueCount, publicDomainBefore, runs } from '../../lib/data';
import { span } from '../hero/util';

const Column = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <div>
    <h3 className="bi-mono mb-3 text-neutral-500">{title}</h3>
    <div className="bi-mono flex flex-col gap-1 normal-case">{children}</div>
  </div>
);

const IA = 'https://archive.org/details/';

export const ColophonFooter = () => (
  <footer className="mt-32 px-6 pt-10 pb-12 md:px-12">
    <div className="grid grid-cols-2 gap-x-6 gap-y-10 border-t border-neutral-200 pt-10 md:grid-cols-3 lg:grid-cols-6">
      <Column title="Back Issues">
        <span>
          {runs.length} runs, {issueCount} issues.
        </span>
        <span className="text-neutral-500">
          Scanned magazines from the Internet Archive, shelved run by run.
        </span>
      </Column>
      <Column title="Sources">
        <a
          className="bi-link"
          href={IA + 'magazine_rack'}
          target="_blank"
          rel="noreferrer"
        >
          Magazine Rack ↗
        </a>
        {[...new Set(runs.map((run) => run.collection))].map((collection) => (
          <a
            key={collection}
            className="bi-link text-neutral-500"
            href={IA + collection}
            target="_blank"
            rel="noreferrer"
          >
            {collection} ↗
          </a>
        ))}
      </Column>
      <Column title="Data">
        <span>Indexed {data.generated}</span>
        <span className="text-neutral-500">
          Colours sampled from each cover: mean, spine edge, loudest.
        </span>
      </Column>
      <Column title="Rights">
        <span>
          Covers shown as thumbnails with links to the Internet Archive. Pages
          are streamed from archive.org for public-domain issues only.
        </span>
        <span className="text-neutral-500">
          In-house reader: Weird Tales before {publicDomainBefore}.
        </span>
      </Column>
      <Column title="Type">
        <span>Geist and Geist Mono</span>
        <span className="text-neutral-500">SIL Open Font License 1.1</span>
      </Column>
      <Column title="Credits">
        <span>
          Scans and metadata: the Internet Archive and the people who upload to
          it.
        </span>
        <a
          className="bi-link text-neutral-500"
          href="https://archive.org/donate"
          target="_blank"
          rel="noreferrer"
        >
          Support the Archive ↗
        </a>
      </Column>
    </div>
    <div className="bi-mono mt-16 flex justify-between text-neutral-500">
      <span>A lab prototype · mislavjc.com</span>
      <span>
        {span.from}–{span.to}
      </span>
    </div>
  </footer>
);
