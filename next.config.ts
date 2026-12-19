import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The card image route reads these with fs, which tracing cannot see.
  outputFileTracingIncludes: {
    "/api/card/[username]/image": ["./assets/fonts/*.ttf"],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
    ],
  },
};

export default nextConfig;
