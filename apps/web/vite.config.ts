import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => {
  const base = mode === "cpanel-root" || mode === "cpanel-root-temporary"
    ? "/"
    : mode.startsWith("cpanel")
      ? "/app/"
      : "/";
  return {
    base,
    server: {
      host: true, // Expone el servidor en la red local (0.0.0.0)
      port: 5173,
      proxy: {
        "/api": {
          target: "http://127.0.0.1:3000",
          changeOrigin: true,
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: ["favicon.svg"],
        manifest: {
          id: base,
          start_url: base,
          scope: base,
          name: "Ritual Coffee Lab",
          short_name: "Ritual Coffee",
          description:
            "PWA de caf\u00e9 de especialidad, m\u00e9todos de extracci\u00f3n y gesti\u00f3n de barra.",
          theme_color: "#09342A",
          background_color: "#FEFADF",
          display: "standalone",
          orientation: "portrait",
          icons: [
            {
              src: `${base}logo.jpeg`,
              sizes: "192x192 512x512",
              type: "image/jpeg",
              purpose: "any maskable",
            },
          ],
        },
        workbox: {
          navigateFallbackDenylist: [/\/api(?:\/|$)/, /\/robots\.txt$/, /\/sitemap\.xml$/],
          globPatterns: ["**/*.{js,css,html,svg,png,jpg,jpeg,woff2}"],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/images\.unsplash\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "unsplash-images-cache",
                expiration: {
                  maxEntries: 50,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "google-fonts-cache",
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
                },
              },
            },
          ],
        },
      }),
    ],
  };
});
