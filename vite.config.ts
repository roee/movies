import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Not "assets": a flaw in an earlier version could leave browsers holding a broken copy of files under that name for a year.
export default defineConfig({ plugins: [react()], build: { assetsDir: "app" }, server: { port: 5175 } });
