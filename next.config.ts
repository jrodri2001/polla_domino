import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Pin the project root: a package.json/lockfile higher up the directory tree
  // otherwise makes Turbopack pick the wrong root (and watch far too much).
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
