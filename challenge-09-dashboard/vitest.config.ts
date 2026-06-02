import { defineConfig } from "vitest/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: [path.resolve(__dirname, "src/test/setup.ts")],
    css: true,
    server: {
      deps: {
        inline: [
          "react",
          "react-dom",
          "react/jsx-dev-runtime",
          "react/jsx-runtime",
        ],
      },
    },
  },
});
