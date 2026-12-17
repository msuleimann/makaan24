/** @type {import('next').NextConfig} */
const nextConfig = {
  // Disable optimization that causes icon import issues
  experimental: {
    optimizeCss: false,
    optimizePackageImports: [],
  },
  
  // Image optimization
  images: {
    formats: ['image/webp', 'image/avif'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  
  // Compression
  compress: true,
  
  // TypeScript configuration
  typescript: {
    ignoreBuildErrors: false,
  },
  
  // ESLint configuration
  eslint: {
    ignoreDuringBuilds: true, // Temporarily ignore during builds
  },
  
  // Output configuration for deployment
  output: 'standalone',
  
  // Trailing slash handling
  trailingSlash: false,
  
  // React strict mode
  reactStrictMode: true,
  
  // SWC minification
  swcMinify: true,
  
  // Powered by header
  poweredByHeader: false,
};

module.exports = nextConfig;

