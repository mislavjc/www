import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { Footer } from '../../components/footer/footer';
import { loadPerson, personParams } from '../../components/person/load';
import { PersonPage } from '../../components/person/person-page';

/** Everyone credited in two or more issues is built ahead; the rest render on first visit. */
export const generateStaticParams = personParams;

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> => {
  const data = loadPerson((await params).slug);
  return { title: (data?.person.name ?? 'Person') + ' · Back Issues (lab)' };
};

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const data = loadPerson((await params).slug);
  if (!data) notFound();
  return (
    <div className="px-(--ds-gutter)">
      <main>
        <PersonPage data={data} />
      </main>
      <Footer />
    </div>
  );
}
