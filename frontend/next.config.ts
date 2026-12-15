import type { NextConfig } from "next";

const config: NextConfig = {
  // The supplied WebPs are already compressed and kept intact for the product gallery.
  images: { unoptimized: true },
  devIndicators: false,
  poweredByHeader: false,
  turbopack: { root: process.cwd() },
};

export default config;
