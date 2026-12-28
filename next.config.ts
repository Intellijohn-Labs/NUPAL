import type { NextConfig } from "next";
import { oldLinkRedirects } from "./src/lib/old-links";

const nextConfig: NextConfig = {
  images: {
    // Uploaded images come from Supabase Storage, Vercel Blob, or /uploads on the same server.
    remotePatterns: [
      { protocol: "https", hostname: "**.supabase.co", pathname: "/storage/v1/object/public/**" },
      { protocol: "https", hostname: "**.public.blob.vercel-storage.com" },
    ],
  },
  eslint: { ignoreDuringBuilds: true },
  // The About page is now "Our Story" (team direction, Nov 2026). Old links keep working.
  async redirects() {
    return [
      { source: "/about-us", destination: "/our-story", permanent: true },
      { source: "/alopecia", destination: "/success-stories?concern=hair-care#results", permanent: true },
      // Success Stories (Dec 2026) replaces Customer Experiences, Customer Reviews and Real Results
      { source: "/stories", destination: "/success-stories#stories", permanent: true },
      { source: "/reviews", destination: "/success-stories#reviews", permanent: true },
      { source: "/results", destination: "/success-stories#results", permanent: true },
      // concern addresses renamed to match their names (client corrections, Dec 2026)
      { source: "/concern/piles-care", destination: "/concern/anorectal-care", permanent: true },
      { source: "/concern/digestion-acidity", destination: "/concern/digestive-gut-health", permanent: true },
      // pages of the old WordPress shop
      ...oldLinkRedirects,
    ];
  },
  experimental: {
    serverActions: { bodySizeLimit: "8mb" },
  },
};

export default nextConfig;
