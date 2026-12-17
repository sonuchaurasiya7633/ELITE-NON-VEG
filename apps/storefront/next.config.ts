import fs from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';

// Hydrate NEXT_PUBLIC_* variables from monorepo root .env when running inside apps/storefront
const rootEnvPath = path.resolve(process.cwd(), '../../.env');
if (fs.existsSync(rootEnvPath)) {
  const lines = fs.readFileSync(rootEnvPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^(NEXT_PUBLIC_[A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
    }
  }
}

const API_INTERNAL = (process.env.API_INTERNAL_URL || 'http://127.0.0.1:5000').replace(/\/$/, '');

const nextConfig: NextConfig = {
  transpilePackages: ['@elite/ui', '@elite/api-client', '@elite/constants', '@elite/types'],
  images: {
    unoptimized: true,
  },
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
