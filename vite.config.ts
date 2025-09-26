import { defineConfig } from "vite";
import { remix } from "@remix-run/dev";

export default defineConfig({
  plugins: [
    remix({
      future: {
        v3_fetcherPersist: true,
        v3_relativeSplatPath: true,
        v3_throwAbortReason: true,
      },
    }),
  ],
  resolve: {
    alias: {
      "~": "/app",
    },
  },
  ssr: {
    noExternal: ['micro'] // Include micro in server build
  }
});