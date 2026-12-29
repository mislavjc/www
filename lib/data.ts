// Shared data for hero and section components

export const concerts = [
  {
    date: '2026-08-09',
    artist: 'Ninajirachi',
    location: 'Katowice',
    spotifyUrl: 'https://open.spotify.com/artist/3MekbRujJg5VZThubOlrkR',
  },
  {
    date: '2026-08-09',
    artist: 'LSD and the Search for God',
    location: 'Katowice',
    spotifyUrl: 'https://open.spotify.com/artist/2feOOr1Yjovo67byuxvjZv',
  },
  {
    date: '2026-08-08',
    artist: 'Yung Lean & Bladee',
    acts: ['Yung Lean', 'Bladee'],
    location: 'Katowice',
    spotifyUrl: 'https://open.spotify.com/artist/67lytN32YpUxiSeWlKfHJ3',
  },
  {
    date: '2026-08-08',
    artist: 'Sega Bodega',
    location: 'Katowice',
    spotifyUrl: 'https://open.spotify.com/artist/1ZvF4Sgnre3Rk2CpiNy077',
  },
  {
    date: '2026-08-07',
    artist: 'Black Country, New Road',
    location: 'Katowice',
    spotifyUrl: 'https://open.spotify.com/artist/3PP6ghmOlDl2jaKaH0avUN',
  },
  {
    date: '2026-04-16',
    artist: 'STRFKR',
    location: 'Berkeley',
    spotifyUrl: 'https://open.spotify.com/artist/2tVpGVzVLALSAANdFG1u4F',
  },
  {
    date: '2025-12-07',
    artist: 'Bladee',
    location: 'Vienna',
    spotifyUrl: 'https://open.spotify.com/artist/2xvtxDNInKDV4AvGmjw6d1',
  },
  {
    date: '2025-12-01',
    artist: 'Snow Strippers',
    location: 'Brussels',
    spotifyUrl: 'https://open.spotify.com/artist/6TsAG8Ve1icEC8ydeHm3C8',
  },
  {
    date: '2025-08-05',
    artist: 'Röyksopp',
    location: 'Šibenik',
    spotifyUrl: 'https://open.spotify.com/artist/5nPOO9iTcrs9k6yFffPxjH',
  },
  {
    date: '2025-08-03',
    artist: 'The Hellp',
    location: 'Katowice',
    spotifyUrl: 'https://open.spotify.com/artist/5DslL3PUa3BcRlCCEP64A4',
  },
  {
    date: '2025-08-02',
    artist: 'Ecco2k / Have a Nice Life / Panchiko',
    acts: ['Ecco2k', 'Have a Nice Life', 'Panchiko'],
    location: 'Katowice',
    spotifyUrl: 'https://open.spotify.com/artist/6hG0VsXXlD10l60TqiIHIX',
  },
  {
    date: '2025-08-01',
    artist: 'Kraftwerk',
    location: 'Katowice',
    spotifyUrl: 'https://open.spotify.com/artist/0dmPX6ovclgOy8WWJaFEUU',
  },
  {
    date: '2025-05-22',
    artist: '2hollis',
    location: 'Dublin',
    spotifyUrl: 'https://open.spotify.com/artist/72NhFAGG5Pt91VbheJeEPG',
  },
  {
    date: '2025-01-25',
    artist: 'Röyksopp',
    location: 'Milano',
    spotifyUrl: 'https://open.spotify.com/artist/5nPOO9iTcrs9k6yFffPxjH',
  },
  {
    date: '2025-01-22',
    artist: 'JPEGMAFIA',
    location: 'Milano',
    spotifyUrl: 'https://open.spotify.com/artist/6yJ6QQ3Y5l0s0tn7b0arrO',
  },
  {
    date: '2024-11-12',
    artist: 'Snow Strippers',
    location: 'Amsterdam',
    spotifyUrl: 'https://open.spotify.com/artist/6TsAG8Ve1icEC8ydeHm3C8',
  },
  {
    date: '2024-10-21',
    artist: 'The Voidz',
    location: 'NYC',
    spotifyUrl: 'https://open.spotify.com/artist/4nUBBtLtzqZGpdiynTJbYJ',
  },
  {
    date: '2024-10-17',
    artist: 'Bladee',
    location: 'NYC',
    spotifyUrl: 'https://open.spotify.com/artist/2xvtxDNInKDV4AvGmjw6d1',
  },
  {
    date: '2024-10-15',
    artist: 'Xiu Xiu',
    location: 'Brooklyn',
    spotifyUrl: 'https://open.spotify.com/artist/47p4dAOxeClUKIoVgb0BWU',
  },
];

export const projects = [
  {
    name: 'Photography',
    description:
      'Personal photography portfolio. Next.js, Cloudflare R2, Effect.',
    url: 'https://photography.mislavjc.com',
    favicon: '📷',
    highlight: false as const,
    type: 'web' as const,
  },
  {
    name: 'Stoop',
    description:
      'Drop a .zip, .html or .htm and get a live site. Free, no account, public for 24 hours.',
    url: 'https://stoop.run',
    favicon: '/sites/fav/stoop.svg',
    highlight: false as const,
    type: 'web' as const,
  },
  {
    name: 'Ferry',
    description:
      'Organize your library, convert DRM-free EPUBs to AZW3 and send books to your Kindle over USB on Mac.',
    url: 'https://ferry.mislavjc.com',
    favicon: '/sites/fav/ferry.png',
    highlight: false as const,
    type: 'desktop' as const,
  },
  {
    name: 'Rack',
    description:
      'Browse and read back issues of six magazines from 1923 to 1998, scanned by the Internet Archive.',
    url: 'https://rack.mislavjc.com',
    favicon: '/sites/fav/rack.svg',
    highlight: false as const,
    type: 'web' as const,
  },
  {
    name: 'Doseg',
    description:
      'Interactive transit reachability map for Zagreb. Next.js, Rust, OpenTripPlanner.',
    url: 'https://doseg.hr',
    favicon: '🚊',
    highlight: false as const,
    type: 'web' as const,
    // doseg.hr sends X-Frame-Options: DENY / frame-ancestors 'none', so it
    // can't be embedded in an iframe — fall back to a static screenshot.
    preview: '/doseg.png' as const,
  },
  {
    name: 'stamped.today',
    description:
      'Collect stamps of your favorite artists with their monthly listener count frozen in time.',
    url: 'https://stamped.today',
    favicon: '💿',
    highlight: true as const,
    type: 'web' as const,
  },
  {
    name: 'Logokod',
    description:
      'Website for a Zagreb industrial coding, marking and labeling company.',
    url: 'https://logokod.hr',
    favicon: '/sites/fav/logokod.svg',
    highlight: false as const,
    type: 'web' as const,
  },
  {
    name: 'ACJ AIMS',
    description:
      'Corporate website for consulting company. Next.js, Prismic CMS.',
    url: 'https://www.acj-aims.hr/',
    favicon: '💼',
    highlight: false as const,
    type: 'web' as const,
  },
  {
    name: 'Constellator',
    description:
      'AI-powered CLI that transforms GitHub stars into organized Awesome lists.',
    url: 'https://github.com/mislavjc/constellator',
    favicon: '⭐',
    highlight: false as const,
    type: 'cli' as const,
  },
];

// Config
export const currentLocation = 'Zagreb';
