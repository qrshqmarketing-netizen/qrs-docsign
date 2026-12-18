/** @type {import('next').NextConfig} */
// Every page here is private and per-request (the dashboard behind a login, signing pages behind a one-time link), so Cache Components is
// off: nothing is prerendered or cached. Security headers: no framing except our own (the PDF viewer), no referrer sent to other sites (same-origin: 'no-referrer' would make browsers send Origin: null on form posts, which the login rejects), and no
// search engine indexing anywhere.
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
