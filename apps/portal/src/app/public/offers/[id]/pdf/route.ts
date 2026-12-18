import { ertekesitesApi } from "@erp/ertekesites";
import { ajanlatPdf } from "@erp/ertekesites/pdf";
import { ajanlatMegtekintesLimiter, clientKey } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** The token is in the URL: nothing may cache, index or forward it. */
const VEDELEM = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

function uzenet(status: number, szoveg: string, fejlecek: Record<string, string> = {}) {
  return new Response(
    `<!doctype html><html lang="hu"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Árajánlat</title><body style="font-family:system-ui,sans-serif;max-width:28rem;margin:4rem auto;padding:0 1rem"><p>${szoveg}</p></body></html>`,
    {
      status,
      headers: { "Content-Type": "text/html; charset=utf-8", ...VEDELEM, ...fejlecek },
    },
  );
}

/**
 * Public offer PDF (no login), at the address the legacy system e-mailed to customers:
 * `/public/offers/<legacy id>/pdf?token=<token>`.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const limit = ajanlatMegtekintesLimiter.hit(clientKey(request.headers));
  if (!limit.ok)
    return uzenet(429, "Túl sok kérés érkezett. Kérjük, próbálja újra egy perc múlva.", {
      "Retry-After": String(limit.retryAfterSec),
    });

  const { id } = await params;
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const ajanlat = await ertekesitesApi.getPublikusAjanlatTokennel(id, token);
  if (!ajanlat)
    return uzenet(
      404,
      "Ez a hivatkozás érvénytelen, vagy az árajánlat már nem érhető el. Kérdés esetén keresse a SIRONIC munkatársát.",
    );

  const pdf = await ajanlatPdf(ajanlat);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${ajanlat.azonosito.replace(/[^\w-]/g, "_")}.pdf"`,
      ...VEDELEM,
    },
  });
}
