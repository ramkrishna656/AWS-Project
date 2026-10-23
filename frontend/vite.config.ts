import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import viteTsConfigPaths from "vite-tsconfig-paths";

export default defineConfig(async ({ command }) => {
  const nitroPlugins = command === "build"
    ? [(await import("nitro/vite")).nitro({ defaultPreset: process.env.NITRO_PRESET || "node-server" })]
    : [];

  return {
    resolve: {
      alias: {
        "@": "/src",
      },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    server: {
      port: 5173,
      proxy: {
        "/api": {
          target: process.env.VITE_BACKEND_URL || "http://localhost:5001",
          changeOrigin: true,
        },
      },
    },
    plugins: [
      tanstackStart({
        server: { entry: "server" },
      }),
      viteReact(),
      tailwindcss(),
      viteTsConfigPaths({ projects: ["./tsconfig.json"] }),
      ...nitroPlugins,
    ],
  };
});
