// Coordinate e nome di una stazione da ViaggiaTreno.
import { vt } from "./vt.js";

export async function stationInfo(id) {
  const regione = String(await vt(`regione/${id}`, "text")).trim();
  const d = await vt(`dettaglioStazione/${id}/${regione}`, "json");
  const lat = Number(d?.lat), lon = Number(d?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || (!lat && !lon)) return null;
  const nome = d?.localita?.nomeLungo ?? d?.nomeLungo ?? d?.nomeCitta ?? null;
  return { id, nome, lat, lon };
}
