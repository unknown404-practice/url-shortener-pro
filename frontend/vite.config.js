import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    host: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-redux", "@reduxjs/toolkit"],
          "tanstack-vendor": ["@tanstack/react-router", "@tanstack/react-query"],
          charts: ["recharts"],
        },
      },
    },
  },
});
