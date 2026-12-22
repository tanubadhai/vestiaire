import { defineConfig } from "vite";
export default defineConfig(({ mode }) => ({
  plugins:
    mode === "cloud"
      ? [
          {
            name: "offline-index",
            generateBundle(_, bundle) {
              this.emitFile({
                type: "asset",
                fileName: "offline.json",
                source: JSON.stringify(
                  Object.keys(bundle).filter((p) =>
                    /^assets\/.*\.(js|css|woff2)$/.test(p),
                  ),
                ),
              });
            },
          },
        ]
      : [],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/")) return "vendor";
        },
      },
    },
  },
  publicDir: "open",
}));
