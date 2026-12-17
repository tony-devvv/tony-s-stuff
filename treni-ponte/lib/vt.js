// Accesso alle API non ufficiali di ViaggiaTreno (solo lettura).
// Il sito risponde in http: questo server le rende disponibili in https per il widget.
const BASE = "http://www.viaggiatreno.it/infomobilita/resteasy/viaggiatreno/";

export async function vt(path, kind = "json") {
  const r = await fetch(BASE + path, {
    headers: { "User-Agent": "Mozilla/5.0 (treni-ponte)", Accept: "application/json, text/plain, */*" },
    signal: AbortSignal.timeout(8000),
  });
  if (r.status === 204) return kind === "json" ? null : "";
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  if (kind === "text") return r.text();
  const testo = await r.text();
  return testo ? JSON.parse(testo) : null;
}

// ms -> "HH:MM" nell'ora italiana
export function toTime(ms) {
  if (!ms || typeof ms !== "number") return null;
  return new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" }).format(new Date(ms));
}

export function json(res, status, body, cacheSeconds = 0) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (cacheSeconds && status === 200) res.setHeader("Cache-Control", `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds}`);
  else res.setHeader("Cache-Control", "no-store");
  res.status(status).send(JSON.stringify(body));
}
