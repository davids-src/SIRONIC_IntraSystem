/** Asks the ERP to bring a partner's sites up to date (`/api/internal/oldal-admin-sync`). */
export async function kerOldalSzinkront(partnerId: string): Promise<boolean> {
  const url = process.env.ERP_INTERNAL_URL?.trim().replace(/\/+$/, "");
  const token = process.env.PORTAL_SYNC_TOKEN?.trim();
  if (!url || !token) return false;
  try {
    const r = await fetch(`${url}/api/internal/oldal-admin-sync`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ partnerId }),
      redirect: "error",
      signal: AbortSignal.timeout(60_000),
    });
    return r.ok && ((await r.json()) as { ok?: boolean }).ok === true;
  } catch (e) {
    console.error("[erp-szinkron]", e);
    return false;
  }
}
