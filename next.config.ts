import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,

  // sharp and kuromoji are native/filesystem-dependent; keep them external so
  // Next does not try to bundle them (kuromoji reads its dictionary from disk).
  serverExternalPackages: ['sharp', 'kuromoji'],

  // The kuromoji dictionary lives in node_modules and is read at runtime.
  // Without this the standalone output would omit it and slug generation
  // would silently fall back to the romaji-only path.
  outputFileTracingIncludes: {
    '/**': ['./node_modules/kuromoji/dict/**'],
    // Read from disk at request time by the OG image renderer.
    '/api/og': ['./src/lib/seo/fonts/**'],
  },

  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http', hostname: 'localhost' },
      { protocol: 'http', hostname: 'minio' },
    ],
  },

  eslint: {
    // Lint is run explicitly in CI; don't fail production builds on style.
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
