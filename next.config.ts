import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["mammoth"],
  eslint: {
    // Linting runs explicitly via `npm run lint` (ESLint 9 flat config)
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
