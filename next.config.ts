import type { NextConfig } from "next";

const APP_BUILD_ID =
  process.env.VERCEL_DEPLOYMENT_ID ||
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.GIT_COMMIT_SHA ||
  process.env.BUILD_ID ||
  `build-${Date.now()}`;

const nextConfig: NextConfig = {
  compress: true,
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_APP_BUILD_ID: APP_BUILD_ID,
  },
  experimental: {
    optimizePackageImports: [
      "react-icons/fi",
      "react-icons/ri",
      "react-icons/md",
      "react-icons/fa",
      "react-icons/fa6",
      "react-icons/pi",
      "react-icons/si",
      "framer-motion",
    ],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "hotelassets.rankanalytics.in",
      },
    ],
  },
};

export default nextConfig;
