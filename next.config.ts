import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return { beforeFiles: [{
      source: "/",
      has: [{ type: "host", value: "ayenas[.]binamenu[.]my" }],
      destination: "/m/ayenas-lembah-sireh",
    }] };
  },
  experimental: {
    // Benarkan muat naik gambar menu sehingga 5MB melalui server action
    serverActions: { bodySizeLimit: "5mb" },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }],
  },
};

export default nextConfig;
