// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- consumers need these types too
/// <reference path="./pdfmake.d.ts" />
/** Server-side rendering of the offer PDF: branding + logo in, PDF bytes out. */
import { Types } from "mongoose";
import pdfmake from "pdfmake";
import roboto from "pdfmake/fonts/Roboto";
import {
  connectDB,
  dokumentumCegnev,
  getCegesBranding,
  getUploadsBucket,
  Media,
} from "@erp/db-core";
import { ajanlatPdfDefinicio, type AjanlatPdfAdat, type CegAdatok } from "./ajanlat-pdf";

async function logo(mediaId?: string): Promise<CegAdatok["logo"]> {
  if (!mediaId || !Types.ObjectId.isValid(mediaId)) return undefined;
  try {
    await connectDB();
    const media = await Media.findById(mediaId).lean().exec();
    // The logo is a public branding asset; protected files never go on a document.
    if (!media?.gridFsId || media.hozzaferes === "vedett") return undefined;
    const tipus = media.contentType ?? "";
    if (!/^image\/(png|jpe?g|svg\+xml)$/.test(tipus)) return undefined;
    const chunks: Buffer[] = [];
    const stream = getUploadsBucket().openDownloadStream(
      new Types.ObjectId(media.gridFsId),
    );
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    const buffer = Buffer.concat(chunks);
    return tipus === "image/svg+xml"
      ? { svg: buffer.toString("utf8") }
      : { image: `data:${tipus};base64,${buffer.toString("base64")}` };
  } catch {
    return undefined;
  }
}

/** The logo carried over from the legacy CRM, used while Arculat has none. */
function regiLogo(adatUrl?: string): CegAdatok["logo"] {
  return adatUrl && /^data:image\/(png|jpe?g);base64,/.test(adatUrl)
    ? { image: adatUrl }
    : undefined;
}

export async function ajanlatPdf(ajanlat: AjanlatPdfAdat): Promise<Buffer> {
  const b = await getCegesBranding();
  const ceg: CegAdatok = {
    nev: dokumentumCegnev(b),
    cegjegyzekszam: b.cegCegjegyzekszam,
    weboldal: b.cegWeboldal,
    iban: b.cegIban,
    cim: b.cegCim,
    adoszam: b.cegAdoszam,
    telefon: b.cegTelefon,
    email: b.cegEmail,
    bankszamla: b.cegBankszamla,
    logo: (await logo(b.logoId)) ?? regiLogo(b.regiLogoAdatUrl),
  };
  pdfmake.setFonts(roboto);
  // Nothing is fetched from the network, and only the bundled fonts are read from disk.
  pdfmake.setUrlAccessPolicy(() => false);
  pdfmake.setLocalAccessPolicy((ut) => Object.values(roboto.Roboto).includes(ut));
  const render = (c: CegAdatok) =>
    pdfmake.createPdf(ajanlatPdfDefinicio(ajanlat, c)).getBuffer();
  try {
    return await render(ceg);
  } catch (hiba) {
    if (!ceg.logo) throw hiba;
    // A logo file pdfmake cannot read must not block the offer.
    return render({ ...ceg, logo: undefined });
  }
}
