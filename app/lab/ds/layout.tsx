import type { Metadata } from 'next';

import { labFonts } from 'lib/lab/fonts';
import 'lib/lab/tokens.css';

export const metadata: Metadata = {
  title: 'Design system (lab)',
  description: 'Type, colour, surfaces and motion shared by the lab routes.',
  robots: { index: false, follow: false, nocache: true },
};

export default function DesignSystemLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={'ds-root ds-shell ' + labFonts}>{children}</div>;
}
