/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  poweredByHeader: false,
  pageExtensions: ["page.js"],
  async redirects() {
    return [{ source: "/", destination: "/reservations", permanent: false }];
  },
  async headers() {
    return [{
      source: "/reservations/:path+",
      headers: [
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "private, no-store" }
      ]
    }];
  }
};
