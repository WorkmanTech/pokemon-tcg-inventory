import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
    alias: {
      // jsdom defaults to the browser export condition, which makes
      // `server-only` throw on import. Tests run server-side, so map it to
      // a noop — mirrors how Next bundles server-only code.
      "server-only": new URL("./vitest.server-only-shim.ts", import.meta.url).pathname,
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    globals: true,
    css: true,
  },
});
