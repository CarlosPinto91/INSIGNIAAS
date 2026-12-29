import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve("src"), "next/dynamic": path.resolve("sites/dynamic.tsx") },
  },
  build: { outDir: "dist/client", emptyOutDir: true },
  server: { proxy: { "/api": "http://127.0.0.1:8787" } },
});
