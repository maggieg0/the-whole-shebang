import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Photos are resized in the browser first, but still need a bit more room than the 1 MB default.
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
};

export default nextConfig;
