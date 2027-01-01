/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      // Maker photo uploads travel through server actions. Photos may be up to 10 MB.
      bodySizeLimit: '12mb',
    },
  },
}

export default nextConfig
