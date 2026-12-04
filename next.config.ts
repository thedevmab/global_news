import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["sharp"],
  // News content is request-time/DB-backed; Cache Components prerender
  // conflicts with Date/DB usage across public layouts. Use path/tag
  // revalidation (revalidatePath / revalidateTag) instead.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  compress: true,
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "i.ytimg.com",
        pathname: "/vi/**",
      },
      {
        protocol: "https",
        hostname: "i1.ytimg.com",
        pathname: "/vi/**",
      },
      {
        protocol: "https",
        hostname: "i2.ytimg.com",
        pathname: "/vi/**",
      },
      {
        protocol: "https",
        hostname: "i3.ytimg.com",
        pathname: "/vi/**",
      },
      {
        protocol: "https",
        hostname: "i4.ytimg.com",
        pathname: "/vi/**",
      },
      {
        protocol: "https",
        hostname: "a.espncdn.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "a1.espncdn.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "a2.espncdn.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "a3.espncdn.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "a4.espncdn.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "espnmedia-cdn.akamaized.net",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "crests.football-data.org",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "www.thesportsdb.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "r2.thesportsdb.com",
        pathname: "/**",
      },
    ],
  },
  async rewrites() {
    return [{ source: "/media/:path*", destination: "/api/media/:path*" }];
  },
  async headers() {
    return [
      {
        source: "/brand/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "date-fns"],
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
};

export default nextConfig;
