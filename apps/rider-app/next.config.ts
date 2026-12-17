import type { NextConfig } from 'next';

const API_INTERNAL = (process.env.API_INTERNAL_URL || 'http://127.0.0.1:5000').replace(/\/$/, '');

const nextConfig: NextConfig = {
  transpilePackages: ['@elite/ui', '@elite/api-client', '@elite/constants', '@elite/types'],
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${API_INTERNAL}/api/v1/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/manifest.json',
        headers: [
          { key: 'Content-Type', value: 'application/manifest+json; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache' },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ];
  },
};

export default nextConfig;
