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
function gpsTimestampToMs(value) {
  if (value == null || value === "") return null;
  if (typeof value === "string" && !/^\d+(\.\d+)?$/.test(value)) {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  if (n > 1e12) return n;                 // Unix milliseconds
  if (n > 1.65e9) return n * 1000;        // Unix seconds
  return Date.UTC(1980, 0, 6) + (n - 18) * 1000; // GPS seconds
}
function telemetryFreshness(payload) {
  const found = [];
  const walk = (node, depth = 0) => {
    if (!node || typeof node !== "object" || depth > 8) return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }
    const lat = Number(node.lat ?? node.latitude);
    const lon = Number(node.lon ?? node.lng ?? node.longitude);
    const time = gpsTimestampToMs(node.gps_time ?? node.gps_s ?? node.gps ?? node.timestamp ?? node.utc ?? node.time ?? node.ts);
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && time != null) {
      found.push({ ageSeconds: Math.max(0, (Date.now() - time) / 1000), veh: node.veh ?? node.vehicle ?? node.name ?? "vehículo" });
    }
    for (const value of Object.values(node)) if (value && typeof value === "object") walk(value, depth + 1);
  };
  walk(payload);
  const fresh = found.filter(item => item.ageSeconds <= 120);
  return { count: found.length, freshCount: fresh.length, oldestAge: found.length ? Math.max(...found.map(item => item.ageSeconds)) : null, newestAge: found.length ? Math.min(...found.map(item => item.ageSeconds)) : null };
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
import {Archive,route} from "./archive.mjs";
export { Archive };
export default {
  async scheduled(event,env) {
    await env.ARCHIVE.getByName("tracker").fetch("https://internal/tick");
  },
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (["/reviews","/flights","/push/check","/profile","/archive","/status","/push","/push/test"].includes(path))return route(request,env);
    const origin = request.headers.get("Origin") || "";
    const allowed = env.ALLOWED_ORIGIN || "*";
    const cors = corsHeaders(origin, allowed);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Max-Age": "86400" } });
    }
    const url = new URL(request.url);
    if (request.method !== "GET" || !["/", "/telemetry", "/health", "/cameras"].includes(url.pathname)) {
      return jsonResponse({ error: "Not found" }, 404, cors);
    }
    if (allowed !== "*" && origin && origin !== allowed) {
      return jsonResponse({ error: "Origin not allowed" }, 403, cors);
    }
    if (path === "/cameras") {
      try {
        const res = await fetch("https://labpadre.com/ondemand/links_data.js", {
          signal: AbortSignal.timeout(3500), cf: { cacheEverything: true, cacheTtl: 60 }
        });
        if (!res.ok) throw Error();
        // Treat the provider's public directory as text. Never execute remote JS.
        const list = (await res.text()).match(/\bliveStreamLinks\s*=\s*\[([^\]]*)\]/)?.[1] || "";
        const cameras = {};
        for (const [,name,id] of list.matchAll(/\{\s*name:\s*"(Labcam|Rover 1|Rover 2|Nerdle(?: Cam)?)"\s*,\s*url:\s*"https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"\s*\}/gi)) {
          cameras[/^nerdle/i.test(name) ? "nerdle" : /^lab/i.test(name) ? "lab" : name.endsWith("2") ? "rover2" : "rover"] = id;
        }
        if (Object.keys(cameras).length) return jsonResponse({ cameras }, 200, cors);
      } catch { /* The client can still offer the last known links. */ }
      return jsonResponse({ error: "Camera directory unavailable" }, 503, cors);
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
    const assessed = results.map(result => result.ok && hasPayload(result.data)
      ? { ...result, freshness: telemetryFreshness(result.data) } : result);
    const diagnostics = assessed.map(result => {
      if (!result.ok) return result.source.name + ": " + result.error;
      if (!hasPayload(result.data)) return result.source.name + ": JSON correcto · vacío";
      if (!result.freshness?.count) return result.source.name + ": JSON correcto · sin muestras GPS identificables";
      return result.source.name + ": " + result.freshness.freshCount + "/" + result.freshness.count +
        " muestras GPS recientes · edad más nueva " + Math.round(result.freshness.newestAge) + " s";
    });
    const selected = assessed.find(result => result.ok && hasPayload(result.data) && result.freshness?.freshCount > 0);
    const stale = assessed.find(result => result.ok && hasPayload(result.data) && result.freshness?.count > 0);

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
    if (stale) {
      return jsonResponse(stale.data, 200, {
        ...cors,
        "X-Tracker-Source": stale.source.name,
        "X-Tracker-Status": "stale",
        "X-Tracker-Retrieved-At": new Date().toISOString(),
        "X-Tracker-Diagnostics": diagnostics.join(" | ").slice(0, 1800),
        "Cache-Control": "no-store"
      });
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
