import { redirect } from 'next/navigation';

import { personSlugName } from '../../lib/data-server';

/** A person is the wall searched for their name. */
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const name = personSlugName(slug) ?? slug.replace(/-/g, ' ');
  redirect('/lab/back-issues?q=' + encodeURIComponent(name));
}
