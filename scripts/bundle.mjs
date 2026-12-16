// Turns the React Router build into the committed files Crige installs: dist/worker/index.js and dist/client/.
import { cpSync, rmSync } from "node:fs";
import { build } from "esbuild";

rmSync("dist", { recursive: true, force: true });
cpSync("build/client", "dist/client", { recursive: true, filter: (p) => !p.includes(".vite") });
await build({
  entryPoints: ["build/server/index.js"],
  outfile: "dist/worker/index.js",
  bundle: true,
  format: "esm",
  platform: "neutral",
  minify: true,
  legalComments: "eof",
  external: ["node:*", "cloudflare:*"],
});
