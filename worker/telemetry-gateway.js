/**
 * Starship Tracker — edge telemetry gateway for Cloudflare Workers.
 *
 * Deploy as a Worker and set ALLOWED_ORIGIN to the exact GitHub Pages origin.
 * The browser polls this endpoint; the Worker performs upstream requests so
 * browser CORS restrictions do not block the public feeds.
 *
 * This gateway never creates or predicts vehicle positions. It only relays
 * JSON returned by the configured public tracker feeds.
 */
const SOURCES = [
  { name: "SpaceX · oficial", url: "https://content.spacex.com/cms-assets/starship_tracker_public.json", official: true },
  { name: "SpaceX · CDN oficial", url: "https://sxcontent9668.azureedge.us/cms-assets/starship_tracker_public.json", official: true },
  { name: "Beyond Stage Zero · espejo", url: "https://starship.beyondstagezero.com/api/tracker", official: false },
  { name: "StarDash · espejo", url: "https://stardash.live/api/feed", official: false }
];
const CACHE_KEY = "https://starship-tracker-edge.invalid/last-good-telemetry";
const CACHE_TTL_SECONDS = 1800;

function corsHeaders(origin, allowedOrigin) {
  const permitted = allowedOrigin || "*";
  return {
    "Access-Control-Allow-Origin": permitted === "*" ? "*" : permitted,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Expose-Headers": "X-Tracker-Source, X-Tracker-Status, X-Tracker-Retrieved-At, X-Tracker-Diagnostics",
    "Vary": "Origin"
  };
}
function jsonResponse(payload, status, headers) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers }
  });
}
function hasPayload(value) {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.length > 0;
  return Object.keys(value).length > 0;
}
async function readSource(source) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const response = await fetch(source.url, {
      method: "GET",
      headers: { "Accept": "application/json" },
      signal: controller.signal,
      cf: { cacheTtl: 0, cacheEverything: false }
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const text = await response.text();
    let data;
    try { data = JSON.parse(text); }
    catch { throw new Error("Respuesta no JSON"); }
    return { source, data };
  } finally {
    clearTimeout(timer);
  }
}
export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin") || "";
    const allowed = env.ALLOWED_ORIGIN || "*";
    const cors = corsHeaders(origin, allowed);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Max-Age": "86400" } });
    }
    const url = new URL(request.url);
    if (request.method !== "GET" || !["/", "/telemetry", "/health"].includes(url.pathname)) {
      return jsonResponse({ error: "Not found" }, 404, cors);
    }
    if (allowed !== "*" && origin && origin !== allowed) {
      return jsonResponse({ error: "Origin not allowed" }, 403, cors);
    }
    if (url.pathname === "/health") {
      return jsonResponse({ service: "starship-tracker-telemetry-gateway", status: "ok", sources: SOURCES.map(s => s.name) }, 200, cors);
    }

    const cache = caches.default;
    const cacheRequest = new Request(CACHE_KEY);
    const results = await Promise.all(SOURCES.map(async source => {
      try { return { ok: true, ...(await readSource(source)) }; }
      catch (error) { return { ok: false, source, error: error?.name === "AbortError" ? "Timeout" : String(error?.message || error) }; }
    }));
    const diagnostics = results.map(result => result.ok
      ? result.source.name + ": JSON correcto" + (hasPayload(result.data) ? "" : " · vacío")
      : result.source.name + ": " + result.error);
    const selected = results.find(result => result.ok && hasPayload(result.data));

    if (selected) {
      const retrievedAt = new Date().toISOString();
      const headers = {
        ...cors,
        "X-Tracker-Source": selected.source.name,
        "X-Tracker-Status": selected.source.official ? "live-official-feed" : "live-community-mirror",
        "X-Tracker-Retrieved-At": retrievedAt,
        "X-Tracker-Diagnostics": diagnostics.join(" | ").slice(0, 1800),
        "Cache-Control": "public, max-age=5, s-maxage=5"
      };
      const response = jsonResponse(selected.data, 200, headers);
      ctx.waitUntil(cache.put(cacheRequest, new Response(JSON.stringify(selected.data), {
        status: 200,
        headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=" + CACHE_TTL_SECONDS }
      })));
      return response;
    }

    const previous = await cache.match(cacheRequest);
    if (previous) {
      const body = await previous.json();
      return jsonResponse(body, 200, {
        ...cors,
        "X-Tracker-Source": "Último snapshot válido en caché",
        "X-Tracker-Status": "stale",
        "X-Tracker-Retrieved-At": new Date().toISOString(),
        "X-Tracker-Diagnostics": diagnostics.join(" | ").slice(0, 1800),
        "Cache-Control": "no-store"
      });
    }
    return jsonResponse({}, 200, {
      ...cors,
      "X-Tracker-Source": "Sin fuente disponible",
      "X-Tracker-Status": "empty",
      "X-Tracker-Retrieved-At": new Date().toISOString(),
      "X-Tracker-Diagnostics": diagnostics.join(" | ").slice(0, 1800)
    });
  }
};
