import { BrowsePage } from '../../../components/browse/browse-page';
import { hintKeys } from '../../../components/wall/hint';

/**
 * The browse page for one run, one decade or a run in a decade, prerendered
 * with that filter's first screen. The proxy serves it for those query URLs
 * (/lab/back-issues?run=byte); the address bar keeps the query URL. Three
 * segments deep, so the issue overlay's (.)[run]/[issue] interception never
 * claims it on a soft navigation.
 */
export const generateStaticParams = () =>
  hintKeys().map((filter) => ({ filter }));

export default async function FilteredBrowsePage({
  params,
}: {
  params: Promise<{ filter: string }>;
}) {
  return <BrowsePage filter={(await params).filter} />;
}
