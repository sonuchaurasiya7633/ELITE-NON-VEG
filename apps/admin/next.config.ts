import type { NextConfig } from 'next';

const API_INTERNAL = (process.env.API_INTERNAL_URL || 'http://127.0.0.1:5000').replace(/\/$/, '');
const STOREFRONT_INTERNAL = (process.env.STOREFRONT_INTERNAL_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');

const nextConfig: NextConfig = {
  transpilePackages: ['@elite/ui', '@elite/api-client', '@elite/constants', '@elite/types'],
  images: { unoptimized: true },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${API_INTERNAL}/api/v1/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: `${API_INTERNAL}/uploads/:path*`,
      },
      {
        source: '/images/:path*',
        destination: `${STOREFRONT_INTERNAL}/images/:path*`,
      },
      {
        source: '/image/:path*',
        destination: `${STOREFRONT_INTERNAL}/image/:path*`,
      },
      {
        source: '/assets/:path*',
        destination: `${STOREFRONT_INTERNAL}/assets/:path*`,
      },
    ];
  },
};

export default nextConfig;
