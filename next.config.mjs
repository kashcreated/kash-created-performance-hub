/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
      {
        // Meta ad creative thumbnail/image URLs are served from Facebook's
        // CDN — without this, next/image hard-blocks them at request time
        // the moment real creative data starts flowing in from the Meta sync.
        protocol: "https",
        hostname: "*.fbcdn.net",
      },
    ],
  },
};

export default nextConfig;
