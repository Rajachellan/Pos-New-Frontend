import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  compress: true,
  poweredByHeader: false,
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
