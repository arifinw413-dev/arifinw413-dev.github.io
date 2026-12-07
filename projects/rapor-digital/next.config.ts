import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV === 'development';

const config: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: '2mb',
      ...(isDev
        ? {
            allowedOrigins: [
              'localhost:3000',
              '17tkk19j-3000.asse.devtunnels.ms',
              '**.devtunnels.ms',
              '**.lhr.life',
              '**.trycloudflare.com',
              '**.ngrok-free.app',
            ],
          }
        : {}),
    },
  },
};
export default config;
