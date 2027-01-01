/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [
      {
        source: '/beyond-the-veil/preview/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
          { key: 'Cache-Control', value: 'private, no-store' },
        ],
      },
      {
        source: '/community/codex/preview/living-page/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
          { key: 'Cache-Control', value: 'private, no-store' },
        ],
      },
    ]
  },
  experimental: {
    outputFileTracingIncludes: {
      '/community/codex/preview/living-page/content': ['./private/living-compendium/prototype.html'],
      '/community/(codex)/codex/preview/living-page/content': ['./private/living-compendium/prototype.html'],
    },
    serverActions: {
      // Maker photo uploads travel through server actions. Photos may be up to 10 MB.
      bodySizeLimit: '12mb',
    },
  },
}

export default nextConfig
