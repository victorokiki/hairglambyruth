/** @type {import('next').NextConfig} */
const nextConfig = {
  // A self-contained copy of the site that runs on cPanel's Node.js hosting. See "Going live" in the README.
  output: 'standalone',
  // Keeps the /about/ style addresses the site already uses.
  trailingSlash: true,
  devIndicators: false,
  // Lets a phone on the same Wi-Fi preview the dev server with live updates. Only affects `next dev`.
  // The trycloudflare address is a Cloudflare quick tunnel, for showing the dev site to someone off the Wi-Fi.
  allowedDevOrigins: ['10.0.0.23', '*.trycloudflare.com'],
  // The logo, icons and share picture come from the salon's own folder. See src/app/api/salon.
  async rewrites() {
    const files = ['logo.png', 'share.jpg', 'favicon.ico', 'favicon-16.png', 'favicon-32.png', 'favicon-48.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
    return files.map((file) => ({ source: `/${file}`, destination: `/api/salon/${file}` }));
  },
  // While testing on a phone, Safari kept old stylesheets because the dev server marks them unchanged.
  // In development only, browsers fetch them fresh every time.
  async headers() {
    if (process.env.NODE_ENV !== 'development') return [];
    return [{ source: '/_next/static/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] }];
  },
  // Photos are resized ahead of time, because shared hosting can't do it while visitors wait.
  // deviceSizes must match WIDTHS in scripts/resize-photos.mjs.
  images: {
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
    deviceSizes: [500, 750, 1000, 1500],
    imageSizes: [],
  },
};

export default nextConfig;
