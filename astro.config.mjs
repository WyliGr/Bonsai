import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  output: 'server',
  adapter: node({
    mode: 'standalone',
  }),
  vite: {
    plugins: [tailwindcss()],
  },
  security: {
    // Proxy-aware CSRF origin validation is enforced in src/middleware.ts
    checkOrigin: false,
  },
});
