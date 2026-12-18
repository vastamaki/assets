import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const root = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@vastamaki/assets/assets.css": root("../assets.css"),
      "@vastamaki/assets/react": root("../src/react/index.ts"),
      "@vastamaki/assets": root("../src/index.ts"),
      "@": root("./src"),
    },
  },
  server: { fs: { allow: [".."] } },
});
