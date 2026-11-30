import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

// Keep local frontend development connected to the local API so maintenance
// state and platform data come from the backend being edited. Set
// API_PROXY_TARGET when intentionally pointing the dev UI at another API.
const apiProxyTarget = process.env.API_PROXY_TARGET || 'http://localhost:5000'

export default defineConfig({
  plugins: [
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      // Alias @ to the src directory
      '@': path.resolve(__dirname, './src'),
    },
  },

  // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
  assetsInclude: ['**/*.svg', '**/*.csv'],

  server: {
    allowedHosts: ['*'],
    proxy: {
      // Proxy API requests to the backend during development to avoid CORS issues
      '/api': {
        target: apiProxyTarget,
        changeOrigin: true,
        secure: true,
        // No rewrite needed; keep the /api prefix
      },
    },
  },
})
