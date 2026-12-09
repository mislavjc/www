import type { NextConfig } from 'next';
import { withPlausibleProxy } from 'next-plausible';

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'i.scdn.co',
      },
      {
        protocol: 'https',
        hostname: 'r2.photography.mislavjc.com',
      },
    ],
  },
  async headers() {
    return [
      {
        // Content-hashed: the hash in the path changes with the data.
        source: '/lab/back-issues/blurs/:hash',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
  experimental: {
    useCache: true,
  },
};

export default withPlausibleProxy({
  src: 'https://plausible.io/js/pa-rQLYFqZpljnfroAtP9FyS.js',
})(nextConfig);
