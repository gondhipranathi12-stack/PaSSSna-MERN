import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { realpathSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export default defineConfig({
  root: realpathSync(dirname(fileURLToPath(import.meta.url))),
  plugins: [react()],
  server: {
    watch: {
      usePolling: true
    },
    host: true,
    proxy: {
      "/api": {
        target: process.env.VITE_PROXY_TARGET || "http://localhost:5000",
        changeOrigin: true
      },
      "/socket.io": {
        target: process.env.VITE_PROXY_TARGET || "http://localhost:5000",
        ws: true
      }
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('framer-motion')) return 'vendor-framer';
            if (id.includes('recharts')) return 'vendor-recharts';
            return 'vendor';
          }
        }
      }
    }
  }
});
