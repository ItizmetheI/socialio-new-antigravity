// Vite build plugin: after the app is built, give every public page its own
// HTML file with that page's <head> (title, description, canonical, share
// tags, structured data) AND its full text, rendered at build time from the
// same React code (src/entry-prerender.tsx). Crawlers that don't run
// JavaScript, such as AI assistants and link previews, read the real page;
// visitors' browsers start the app as usual and it replaces the markup.
// Also writes sitemap.xml, llms.txt + llms-full.txt (scripts/llmsText.ts), and app-shell.html, the empty page
// the dashboards are served from (netlify.toml) so they never flash the home page.
// Hosts serve dist/<page>/index.html for that page.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import react from "@vitejs/plugin-react";
import { build, type Plugin } from "vite";
import { PUBLIC_PATHS, canonicalFor, headTags } from "../src/seo/pages";
import { llmsFull, llmsTxt } from "./llmsText";

const PLACEHOLDER = "<title>Socialio</title>";
const ROOT = '<div id="root"></div>';

// Bundles src/entry-prerender.tsx for Node and returns its render().
async function loadRenderer(root: string, mode: string): Promise<(url: string) => Promise<string>> {
  const outDir = path.join(root, "node_modules", ".prerender");
  await build({
    configFile: false,
    root,
    mode,
    logLevel: "warn",
    plugins: [react()],
    resolve: { alias: { "@": root } },
    ssr: { noExternal: true },
    build: {
      ssr: path.join(root, "src/entry-prerender.tsx"),
      outDir,
      emptyOutDir: true,
      rollupOptions: { output: { format: "esm", entryFileNames: "entry-prerender.mjs", inlineDynamicImports: true } },
    },
  });
  const mod = await import(pathToFileURL(path.join(outDir, "entry-prerender.mjs")).href);
  return mod.render;
}

export function seoPages(): Plugin {
  let outDir = "dist";
  let root = process.cwd();
  let mode = "production";
  return {
    name: "socialio-seo-pages",
    apply: "build",
    configResolved(config) {
      root = config.root;
      mode = config.mode;
      outDir = path.resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      const template = fs.readFileSync(path.join(outDir, "index.html"), "utf8");
      if (!template.includes(PLACEHOLDER)) throw new Error(`seoPages: ${PLACEHOLDER} not found in index.html`);
      if (!template.includes(ROOT)) throw new Error(`seoPages: ${ROOT} not found in index.html`);
      fs.writeFileSync(
        path.join(outDir, "app-shell.html"),
        template.replace(PLACEHOLDER, `<title>Socialio</title>
    <meta name="robots" content="noindex, nofollow" />`),
      );
      const render = await loadRenderer(root, mode);
      for (const page of PUBLIC_PATHS) {
        const body = await render(page);
        if (body.length < 500) throw new Error(`seoPages: ${page} rendered almost nothing (${body.length} chars)`);
        if (/<script|hidden id="S:/.test(body)) throw new Error(`seoPages: ${page} has inline scripts or hidden blocks the CSP would break`);
        if (/<video\b[^>]*\ssrc=/.test(body)) throw new Error(`seoPages: ${page} has a video source in the static copy (it would download twice)`);
        const html = template.replace(PLACEHOLDER, headTags(page)).replace(ROOT, `<div id="root">${body}</div>`);
        const file = page === "/" ? path.join(outDir, "index.html") : path.join(outDir, page.slice(1), "index.html");
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, html);
      }
      const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PUBLIC_PATHS.map((p) => `  <url><loc>${canonicalFor(p)}</loc></url>`).join("\n")}
</urlset>
`;
      fs.writeFileSync(path.join(outDir, "sitemap.xml"), sitemap);
      fs.writeFileSync(path.join(outDir, "llms.txt"), llmsTxt());
      fs.writeFileSync(path.join(outDir, "llms-full.txt"), llmsFull());
    },
  };
}
