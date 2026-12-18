import { requirePermission } from "@erp/auth";
import { ertekesitesApi } from "@erp/ertekesites";
import { ERTEKESITES_PERMISSIONS as P } from "@erp/ertekesites/client";
import { ajanlatPdf } from "@erp/ertekesites/pdf";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const user = await requirePermission(P.ajanlatRead);
  const ajanlat = await ertekesitesApi.getAjanlat(
    { userId: user.id, permissions: user.permissions },
    id,
  );
  if (!ajanlat) return new Response(null, { status: 404 });
  const pdf = await ajanlatPdf(ajanlat);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${ajanlat.azonosito.replace(/[^\w-]/g, "_")}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
