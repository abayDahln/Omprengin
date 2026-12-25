import path from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => {
  // Dev-only: where the proxy forwards /api and /uploads. Never used by `vite build`.
  const env = loadEnv(mode, __dirname, "");
  const apiOrigin = (env.VITE_PROXY_API_ORIGIN || "http://localhost:5000").replace(/\/+$/, "");

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: false,
        includeAssets: ["favicon.svg", "icons/icon.svg", "icons/icon-48.png", "icons/icon-32.png", "icons/favicon-16.png", "icons/apple-touch-icon.png"],
        manifest: {
          id: "/",
          name: "Omprengin",
          short_name: "Omprengin",
          description: "Pencatatan pengambilan dan pengembalian ompreng MBG.",
          lang: "id",
          start_url: "/",
          scope: "/",
          display: "standalone",
          orientation: "portrait",
          theme_color: "#0754be",
          background_color: "#f3f7fb",
          categories: ["education", "food", "productivity"],
          icons: [
            { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
            { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,svg,png,ico,webmanifest,woff,woff2}"],
          navigateFallback: "/index.html",
          navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname.startsWith("/api/"),
              handler: "NetworkOnly",
            },
            {
              urlPattern: ({ url }) => url.pathname.startsWith("/uploads/"),
              handler: "CacheFirst",
              options: {
                cacheName: "menu-images",
                expiration: { maxEntries: 60, maxAgeSeconds: 604800 },
              },
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      host: true,
      proxy: {
        "/api": { target: apiOrigin, changeOrigin: false },
        "/uploads": { target: apiOrigin, changeOrigin: false },
      },
    },
  };
});
