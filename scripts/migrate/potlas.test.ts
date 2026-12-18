import { describe, expect, it } from "vitest";
import { tervezPotlast } from "./potlas-lib";

const idmap = (kind: string, legacyId: string, newId: string) => ({
  kind,
  legacyId,
  newId,
});

const forras = {
  crm: {
    offers: [
      {
        _id: "o1",
        offer_number: "OFF-1",
        public_token: "t",
        lines: [{ description: "Kamera", quantity: 2, price_list_item_id: "p1" }],
      },
      {
        _id: "o2",
        offer_number: "OFF-2",
        lines: [{ description: "Kamera", quantity: 2, price_list_item_id: "p1" }],
      },
    ],
    contacts: [{ _id: "c1", active_services: ["SLA"], contract_type: "ongoing" }],
    portalusers: [
      { _id: "u1", contact_id: "c1", email: "A@B.hu", roleKeys: ["partner.admin"] },
    ],
  },
  erp: {
    _migration_idmap: [
      idmap("arlista_tetelek", "p1", "P1"),
      idmap("partner:contact", "c1", "C1"),
    ],
    ertekesites_ajanlatok: [
      { _id: "E1", regiId: "o1", sorok: [{ leiras: "Kamera", mennyiseg: 2 }] },
      { _id: "E2", regiId: "o2", sorok: [{ leiras: "Átírva", mennyiseg: 2 }] },
    ],
    partnerek: [
      {
        _id: "C1",
        regiForras: "contact",
        regiId: "c1",
        nev: "Teszt",
        szerzodesTipus: "project",
      },
    ],
  },
};

describe("tervezPotlast", () => {
  const terv = tervezPotlast(forras);

  it("fills only what is missing and skips edited lines", () => {
    expect(terv.potlasok).toEqual([
      {
        kollekcio: "ertekesites_ajanlatok",
        id: "E1",
        set: { publikusToken: "t", "sorok.0.arlistaTetelId": "P1" },
      },
      { kollekcio: "partnerek", id: "C1", set: { aktivSzolgaltatasok: ["SLA"] } },
    ]);
    expect(terv.figyelmeztetesek).toHaveLength(1);
  });

  it("carries portal users over inactive and does not insert them twice", () => {
    const [u] = terv.beszurasok;
    expect(u?.doc).toMatchObject({
      email: "a@b.hu",
      partnerId: "C1",
      rolak: ["partner-admin"],
      isActive: false,
    });
    const ujra = tervezPotlast({
      ...forras,
      erp: { ...forras.erp, portal_users: [{ email: "a@b.hu" }] },
    });
    expect(ujra.beszurasok).toEqual([]);
  });
});
