import { Footer } from 'components/footer';
import { Navigation } from 'components/navigation';
import { SpotifyIsland } from 'components/spotify-island';

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-stone-50 font-sans text-stone-900">
      <Navigation />
      {children}
      <Footer />
      <SpotifyIsland />
    </div>
  );
}
