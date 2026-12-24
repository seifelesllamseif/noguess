import { join } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const here = import.meta.dirname;

/** `npm run dev`: the page as it is being written, with its API behind it. Who is let in gets the built one. */
const dev = (): Plugin => ({
  name: "noguess-dev",
  apply: "serve",
  async configureServer(server) {
    const ours = () => server.ssrLoadModule(join(here, "lib/server.ts")) as Promise<typeof import("./lib/server.ts")>;
    process.env.NOGUESS_DIR ??= join(here, "data");
    const { open, link } = await ours(), key = await open(join(here, "dist/page"));
    server.printUrls = () => console.log(link((server.httpServer!.address() as { port: number }).port, key));
    server.middlewares.use((req, res, next) => (req.url!.startsWith("/api/") ? void ours().then(({ handle }) => handle(req, res, key), next) : next()));
  },
});

export default defineConfig(({ isSsrBuild }) => ({
  root: join(here, "ui"),
  resolve: { alias: { "@": here } },
  plugins: [react(), tailwindcss(), dev()],
  server: { host: "127.0.0.1", port: 3200 },
  build: isSsrBuild
    ? { outDir: join(here, "dist"), emptyOutDir: false, target: "node22", rolldownOptions: { input: { noguess: join(here, "lib/cli.ts") } } }
    : { outDir: join(here, "dist/page"), emptyOutDir: true, license: { fileName: "licenses.md" } },
}));
