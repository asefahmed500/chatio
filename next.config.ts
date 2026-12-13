import type { NextConfig } from "next"
import path from "node:path"

const nextConfig: NextConfig = {
  turbopack: {
    // Pin the workspace root so Turbopack never infers the App Router
    // folder (`D:\chatio\app`) as the project root.
    root: process.cwd(),
  },
}

export default nextConfig
