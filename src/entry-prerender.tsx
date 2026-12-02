// Build-time only (scripts/seoPages.ts): renders a public page to plain HTML
// so crawlers that don't run JavaScript (AI assistants, link previews) read
// the real text. Visitors' browsers still start the app normally: main.tsx
// uses createRoot, which replaces this markup with the live page.
import { prerenderToNodeStream } from "react-dom/static";
import { StaticRouter } from "react-router-dom";
import { MarketingSite } from "./App";
import { AuthProvider } from "./lib/auth/AuthContext";
import { CartProvider } from "./context/CartContext";

export async function render(url: string): Promise<string> {
  const { prelude } = await prerenderToNodeStream(
    <StaticRouter location={url}>
      <AuthProvider>
        <CartProvider>
          <MarketingSite />
        </CartProvider>
      </AuthProvider>
    </StaticRouter>,
  );
  const chunks: Buffer[] = [];
  for await (const chunk of prelude) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}
