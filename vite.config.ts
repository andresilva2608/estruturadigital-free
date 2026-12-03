import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode, command }) => {
  if (command === 'build' && mode === 'production') {
    const apiBase = process.env.VITE_API_BASE_URL ?? loadEnv(mode, process.cwd(), 'VITE_').VITE_API_BASE_URL;
    let valid = !apiBase || apiBase === '/api/v1';
    try {
      const url = new URL(apiBase || '');
      valid = url.protocol === 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && url.pathname.replace(/\/$/, '') === '/api/v1';
    } catch { /* configuração ausente ou inválida */ }
    if (!valid) throw new Error('Build de produção bloqueado: configure VITE_API_BASE_URL com a API HTTPS de produção (/api/v1).');
  }
  return ({
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:8080" },
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      registerType: "autoUpdate",
      injectManifest: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        globIgnores: ["**/api/**"],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, // 5 MiB — main bundle exceeds default 2 MiB
      },
      // Manifest is injected dynamically per tenant — this is a fallback only
      manifest: {
        name: "Área de Membros",
        short_name: "Estrutura Digital Free",
        id: "/student",
        start_url: "/student",
        scope: "/student",
        display: "standalone",
        launch_handler: { client_mode: "navigate-existing" },
        background_color: "#091c20",
        theme_color: "#102f34",
        icons: [
          { src: "/estrutura-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/estrutura-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      },
      devOptions: {
        enabled: false, // disable SW in dev to avoid caching issues
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  });
});
