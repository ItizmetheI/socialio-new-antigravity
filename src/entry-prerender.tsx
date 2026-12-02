// Build-time only (scripts/seoPages.ts): renders a public page to plain HTML
// so crawlers that don't run JavaScript (AI assistants, link previews) read
// the real text. Visitors' browsers still start the app normally: main.tsx
// uses createRoot, which replaces this markup with the live page.
import { prerenderToNodeStream } from "react-dom/static";
import { StaticRouter } from "react-router-dom";
import { MarketingSite } from "./App";
import { AuthProvider } from "./lib/auth/AuthContext";
import { CartProvider } from "./context/CartContext";

async function renderOnce(url: string): Promise<string> {
  const { prelude } = await prerenderToNodeStream(
    <StaticRouter location={url}>
      <AuthProvider>
        <CartProvider>
          <MarketingSite />
        </CartProvider>
      </AuthProvider>
    </StaticRouter>,
    // React moves large finished sections into hidden blocks shown by an
    // inline script; keep everything in place instead.
    { progressiveChunkSize: Number.MAX_SAFE_INTEGER },
  );
  const chunks: Buffer[] = [];
  for await (const chunk of prelude) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

export async function render(url: string): Promise<string> {
  // The first pass loads the lazily-loaded page sections; on the second they
  // are ready, so React writes the content in place. A single pass would park
  // it in hidden blocks moved into view by inline scripts, which the site's
  // Content-Security-Policy (script-src 'self') blocks.
  await renderOnce(url);
  const html = await renderOnce(url);
  // Anything inline left over would be blocked by the CSP anyway.
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
}
