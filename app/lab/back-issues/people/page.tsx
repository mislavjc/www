import type { Metadata } from 'next';

import { Footer } from '../components/footer/footer';
import { PeopleIndex } from '../components/person/people-index';

export const metadata: Metadata = { title: 'People · Back Issues (lab)' };

export default function Page() {
  return (
    <div className="px-(--ds-gutter)">
      <main>
        <PeopleIndex />
      </main>
      <Footer />
    </div>
  );
}
