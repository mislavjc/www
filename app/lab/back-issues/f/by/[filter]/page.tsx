import { BrowsePage } from '../../../components/browse/browse-page';

/**
 * The browse page for one run, one decade or a run in a decade, prerendered
 * with that filter's first screen. The proxy serves it for those query URLs
 * (/lab/back-issues?run=byte); the address bar keeps the query URL. Three
 * segments deep, so the issue overlay's (.)[run]/[issue] interception never
 * claims it on a soft navigation.
 */
/** None at build time: each filter page renders on its first request and is then cached. */
export const generateStaticParams = () => [];

export default async function FilteredBrowsePage({
  params,
}: {
  params: Promise<{ filter: string }>;
}) {
  return <BrowsePage filter={(await params).filter} />;
}
