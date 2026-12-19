import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
    proxy: {
      "/auth": "http://127.0.0.1:8000",
      "/sessions": "http://127.0.0.1:8000",
      "/upload-analyze": "http://127.0.0.1:8000",
      "/chat-with-file": "http://127.0.0.1:8000",
      "/health": "http://127.0.0.1:8000",
      "/chat": {
        target: "http://127.0.0.1:8000",
        bypass(req) {
          // Let browser navigations/refreshes to /chat or /chat/:sessionId serve the React SPA
          if (req.headers.accept && req.headers.accept.includes("text/html")) {
            return "/index.html";
          }
        },
      },
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
}));
