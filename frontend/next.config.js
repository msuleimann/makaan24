/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export: the same build runs on any static host and inside the Capacitor app.
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
};

module.exports = nextConfig;
