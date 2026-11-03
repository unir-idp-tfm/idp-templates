import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Genera un servidor autocontenido en .next/standalone para una imagen mínima.
  output: 'standalone',
  poweredByHeader: false,
};

export default nextConfig;
