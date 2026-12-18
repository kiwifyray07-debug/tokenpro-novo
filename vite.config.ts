import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.ico", "apple-touch-icon.png", "mask-icon.svg"],
      // IMPORTANT: We use a custom SW (injectManifest) so push notifications can coexist
      // with the PWA service worker (single SW per scope).
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      injectManifest: {
        // Only precache static icons/fonts so deploys never serve stale HTML/JS bundles
        globPatterns: ["**/*.{ico,png,svg,woff2}"],
      },
      manifest: {
        name: "Token Pro",
        short_name: "TokenPro",
        description: "Sua loja de produtos digitais",
        theme_color: "#22c55e",
        background_color: "#0a0c10",
        display: "standalone",
        orientation: "portrait",
        scope: "/",
        start_url: "/",
        // CRITICAL for iOS web push: unique app id
        id: "/?homescreen=1",
        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/pwa-256x256.png",
            sizes: "256x256",
            type: "image/png",
          },
          {
            src: "/pwa-384x384.png",
            sizes: "384x384",
            type: "image/png",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
