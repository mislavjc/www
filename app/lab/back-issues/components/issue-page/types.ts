import type { PersonDetail, PersonLite } from '../../lib/model';

/** A person as the issue page shows them: the index row plus what Wikidata knows. */
export type IssuePerson = PersonLite &
  Partial<
    Pick<
      PersonDetail,
      'summary' | 'wikipedia' | 'wikidata' | 'born' | 'died' | 'isfdb'
    >
  > & {
    /** Only in letter columns: named, but without a person page. */
    minor?: boolean;
  };

/** Everyone the issue's detail names, by id. */
export type IssuePeople = Record<number, IssuePerson>;
