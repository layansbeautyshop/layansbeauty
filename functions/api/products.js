import { saleState, saleCacheSeconds } from '../../new-year-sale.mjs';
import { readProduct, readProducts, readVersion } from '../_lib/catalogue.js';

const json = (body, cacheControl, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cacheControl }
});

// Cache catalogue bodies at the edge, but send a fresh clock on every request.
function clientResponse(response, now) {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Server-Time', String(now));
  headers.set('Date', new Date(now).toUTCString());
  return new Response(response.body, { status: response.status, headers });
}

async function currentVersion(context, cache, origin) {
  const key = new Request(`${origin}/api/products/version`);
  const cached = cache && await cache.match(key);
  if (cached) return cached.text();
  const version = await readVersion(context.env);
  if (cache) context.waitUntil(cache.put(key, new Response(version, { headers: { 'Cache-Control': 'public, s-maxage=30' } })));
  return version;
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const id = url.searchParams.get('id');
  try {
    const now = Date.now();
    if (id !== null) {
      if (!/^[\w-]{1,100}$/.test(id)) return json({ error: 'Invalid product' }, 'no-store', 400);
      const product = await readProduct(context.env, id, now);
      return product ? clientResponse(json(product, 'no-store'), now) : json({ error: 'Product not found' }, 'no-store', 404);
    }
    const cache = globalThis.caches?.default;
    const version = await currentVersion(context, cache, url.origin);
    const key = new Request(`${url.origin}/api/products?v=${encodeURIComponent(version)}&sale=${saleState(now).cacheKey}`);
    const cached = cache && await cache.match(key);
    if (cached) return clientResponse(cached, now);
    const response = json(await readProducts(context.env, now), `public, max-age=${saleCacheSeconds(now)}, s-maxage=${saleCacheSeconds(now, 86400)}`);
    if (cache) context.waitUntil(cache.put(key, response.clone()));
    return clientResponse(response, now);
  } catch (error) {
    console.error('Catalogue read failed', error.status, error.detail || error.message);
    return json({ error: 'Unable to load products' }, 'no-store', 502);
  }
}
