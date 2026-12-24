import { join } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const here = import.meta.dirname

export default defineConfig({
  root: here,
  resolve: { alias: { "@": join(here, "src") } },
  plugins: [react(), tailwindcss()],
  // `npm run dev`: the page as it is being written, in front of a noguess that runs.
  server: { host: "127.0.0.1", port: 3200, proxy: { "/api": `http://127.0.0.1:${process.env.NOGUESS_PORT ?? 6410}` } },
  build: { license: { fileName: "licenses.md" } },
})
