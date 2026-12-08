// Best-effort price lookup from a product page: JSON-LD offers, Open Graph / product meta tags, or itemprop.
// Many big stores block automated requests, so a miss just means "check it yourself".
export async function fetchPrice(url: string): Promise<number | null> {
  try {
    if (!/^https?:\/\//.test(url)) return null;
    const res = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36", accept: "text/html" },
      signal: AbortSignal.timeout(8000),
      redirect: "follow",
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 2_000_000);
    return parsePrice(html);
  } catch {
    return null;
  }
}

export function parsePrice(html: string): number | null {
  const toCents = (v: unknown) => {
    const n = typeof v === "number" ? v : parseFloat(String(v).replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) && n > 0 && n < 1_000_000 ? Math.round(n * 100) : null;
  };
  // 1. JSON-LD Product → offers.price / lowPrice
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const found = findOffer(JSON.parse(m[1].trim()));
      if (found != null) { const c = toCents(found); if (c) return c; }
    } catch { /* ignore bad JSON */ }
  }
  // 2. Meta tags
  const meta = html.match(/<meta[^>]+(?:property|name)=["'](?:product:price:amount|og:price:amount|twitter:data1)["'][^>]+content=["']([^"']+)["']/i)
    ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:product:price:amount|og:price:amount)["']/i);
  if (meta) { const c = toCents(meta[1]); if (c) return c; }
  // 3. itemprop="price"
  const ip = html.match(/itemprop=["']price["'][^>]*content=["']([^"']+)["']/i);
  if (ip) return toCents(ip[1]);
  return null;
}

function findOffer(node: unknown): unknown {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) { for (const n of node) { const r = findOffer(n); if (r != null) return r; } return null; }
  const o = node as Record<string, unknown>;
  if (o.offers) {
    const offers = Array.isArray(o.offers) ? o.offers : [o.offers];
    for (const of of offers) {
      const x = of as Record<string, unknown>;
      if (x.price != null) return x.price;
      if (x.lowPrice != null) return x.lowPrice;
    }
  }
  for (const k of ["@graph", "mainEntity", "itemListElement"]) if (o[k]) { const r = findOffer(o[k]); if (r != null) return r; }
  return null;
}
