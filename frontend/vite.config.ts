import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";
import path from "node:path";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const hosts = env.VITE_ALLOWED_HOSTS?.split(",") || ["localhost"];

  return {
    plugins: [vue()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      target: ["es2020", "safari14", "chrome87"],
      cssTarget: ["safari14", "chrome87"],
      modulePreload: { polyfill: false },
      reportCompressedSize: false,
      chunkSizeWarningLimit: 300,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: [
              "vue",
              "vue-router",
              "pinia",
              "axios",
              "@tanstack/vue-virtual",
            ],
          },
        },
      },
    },
    test: {
      globals: true,
      environment: "happy-dom",
      include: ["src/**/*.{test,spec}.ts"],
    },
    server: {
      host: "0.0.0.0",
      port: 5173,
      hmr: {
        protocol: "wss",
        host: hosts[0],
      },
      watch: {
        usePolling: true,
      },
      allowedHosts: hosts,
    },
  };
});
