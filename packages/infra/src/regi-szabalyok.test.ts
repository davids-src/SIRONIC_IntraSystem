import { describe, expect, it } from "vitest";
import { regiKapcsolas } from "./regi-szabalyok";

const stackek = [
  { id: "s1", nev: "web", portainerStackId: 16, partnerId: "p-stack" },
  { id: "s2", nev: "dup", portainerStackId: 20 },
  { id: "s3", nev: "dup", portainerStackId: 21 },
];
const oldalak = [{ id: "o1", hostnevek: ["pelda.hu", "www.pelda.hu"], partnerId: "p-o" }];

describe("korábbi telepítés → élő stack és oldal", () => {
  it("Portainer azonosító, majd egyértelmű név alapján köt stacket", () => {
    expect(regiKapcsolas({ portainerStackId: 16 }, stackek, []).stack?.id).toBe("s1");
    expect(
      regiKapcsolas({ portainerStackId: 99, stackNev: "web" }, stackek, []).stack?.id,
    ).toBe("s1");
    expect(regiKapcsolas({ stackNev: "dup" }, stackek, []).stack).toBeUndefined();
    expect(regiKapcsolas({}, stackek, []).stack).toBeUndefined();
  });

  it("a domaint kis- és nagybetűtől, www-től függetlenül egyezteti", () => {
    expect(regiKapcsolas({ domain: "WWW.Pelda.hu." }, [], oldalak).oldal?.id).toBe("o1");
    expect(regiKapcsolas({ domain: "masik.hu" }, [], oldalak).oldal).toBeUndefined();
  });

  it("partner: a rögzített, aztán az oldalé, aztán a stacké", () => {
    const r = { portainerStackId: 16, domain: "pelda.hu" };
    expect(regiKapcsolas({ ...r, partnerId: "p-r" }, stackek, oldalak).partnerId).toBe(
      "p-r",
    );
    expect(regiKapcsolas(r, stackek, oldalak).partnerId).toBe("p-o");
    expect(regiKapcsolas(r, stackek, []).partnerId).toBe("p-stack");
    expect(regiKapcsolas({ domain: "x.hu" }, stackek, oldalak).partnerId).toBeUndefined();
  });
});
