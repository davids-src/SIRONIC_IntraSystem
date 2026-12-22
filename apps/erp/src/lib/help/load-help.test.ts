import { describe, expect, it } from "vitest";
import {
  getHelpArticleBySlug,
  getHelpArticlesForUser,
  groupHelpArticlesBySection,
} from "./load-help";

describe("load-help integration", () => {
  it("loads index article for any authenticated user", () => {
    const article = getHelpArticleBySlug("index", []);
    expect(article).not.toBeNull();
    expect(article?.title).toContain("Áttekintés");
  });

  it("filters permission-gated articles", () => {
    const withPerm = getHelpArticlesForUser(["users:read"]);
    const withoutPerm = getHelpArticlesForUser([]);

    expect(withPerm.some((a) => a.slug === "admin-felhasznalok")).toBe(true);
    expect(withoutPerm.some((a) => a.slug === "admin-felhasznalok")).toBe(false);
    expect(withoutPerm.some((a) => a.slug === "index")).toBe(true);
  });

  it("gates the Partnerek articles on their read permissions", () => {
    const slugs = (keys: string[]) => getHelpArticlesForUser(keys).map((a) => a.slug);
    expect(slugs(["partner:partner:read"])).toEqual(
      expect.arrayContaining(["partner-lista", "partner-adatlap"]),
    );
    expect(slugs(["partner:partner:read"])).not.toContain("erdeklodok");
    expect(slugs(["partner:erdeklodo:read"])).toContain("erdeklodok");
    expect(slugs(["partner:erdeklodo:read"])).toContain("erdeklodok-weboldal");
    expect(slugs(["partner:partner:read"])).not.toContain("erdeklodok-weboldal");
    expect(slugs([])).not.toContain("partner-lista");
  });

  it("gates the portal users article on the portal permission", () => {
    const slugs = (keys: string[]) => getHelpArticlesForUser(keys).map((a) => a.slug);
    expect(slugs(["partner:portal:manage"])).toContain("partner-portal-felhasznalok");
    expect(slugs(["partner:partner:read"])).not.toContain("partner-portal-felhasznalok");
  });

  it("gates the Titoktár articles on their permission keys", () => {
    const slugs = (keys: string[]) => getHelpArticlesForUser(keys).map((a) => a.slug);
    expect(slugs(["secrets:titok:read"])).toContain("titoktar");
    expect(slugs(["secrets:titok:read"])).toContain("titoktar-adatlap");
    expect(slugs(["secrets:titok:read"])).not.toContain("titoktar-megosztas");
    expect(slugs(["secrets:titok:share"])).toContain("titoktar-megosztas");
    expect(slugs([])).not.toContain("titoktar");
  });

  it("gates the árlista articles on their page permissions", () => {
    const slugs = (perms: string[]) => getHelpArticlesForUser(perms).map((a) => a.slug);
    expect(slugs([])).not.toContain("arlista-termekek");
    expect(slugs(["arlista:termek:read"])).toContain("arlista-termekek");
    expect(slugs(["arlista:termek:read"])).not.toContain("arlista-szolgaltatasok");
    expect(slugs(["arlista:szolgaltatas:read"])).toContain("arlista-szolgaltatasok");
    expect(slugs(["arlista:szolgaltatas:read"])).not.toContain("arlista-beallitasok");
    expect(slugs(["arlista:beallitas:write"])).toContain("arlista-beallitasok");
  });

  it("gates the Projektek articles on their page permissions", () => {
    const slugs = (keys: string[]) => getHelpArticlesForUser(keys).map((a) => a.slug);
    expect(slugs([])).not.toContain("projekt-lista");
    expect(slugs(["projekt:projekt:read"])).toEqual(
      expect.arrayContaining(["projekt-lista", "projekt-adatlap"]),
    );
    expect(slugs(["projekt:projekt:read"])).toContain("projekt-anyaglista");
    expect(slugs(["projekt:koltseg:read"])).not.toContain("projekt-anyaglista");
    expect(slugs(["projekt:projekt:read"])).not.toContain("projekt-koltsegek");
    expect(slugs(["projekt:koltseg:read"])).toContain("projekt-koltsegek");
    expect(slugs(["projekt:hetiterv:read"])).toContain("projekt-heti-terv");
    expect(slugs(["projekt:projekt:read"])).not.toContain("projekt-heti-terv");
    expect(slugs(["projekt:sablon:read"])).toContain("projekt-sablonok");
    const sections = groupHelpArticlesBySection(
      getHelpArticlesForUser(["projekt:projekt:read", "users:read"]),
    ).map((s) => s.name);
    expect(sections).toContain("Projektek");
    expect(sections.indexOf("Projektek")).toBeLessThan(
      sections.indexOf("Adminisztráció"),
    );
  });

  it("gates the cash flow article on its permission", () => {
    const slugs = (perms: string[]) => getHelpArticlesForUser(perms).map((a) => a.slug);
    expect(slugs(["ertekesites:ajanlat:read"])).not.toContain("cash-flow");
    for (const s of [
      "cash-flow",
      "penzugy-attekintes",
      "penzugy-egyenleg",
      "penzugy-tetelek",
      "penzugy-projektek",
      "penzugy-terv-teny",
      "penzugy-naptar",
      "penzugy-eredmeny",
    ]) {
      expect(slugs(["penzugy:cashflow:read"])).toContain(s);
      expect(slugs(["ertekesites:ajanlat:read"])).not.toContain(s);
    }
    expect(slugs(["penzugy:cashflow:read"])).not.toContain("penzugy-beallitasok");
    expect(slugs(["penzugy:beallitas:write"])).toContain("penzugy-beallitasok");
    expect(slugs(["partner:erdeklodo:read"])).toContain("erdeklodo-forrasok");
    expect(slugs([])).not.toContain("erdeklodo-forrasok");
  });

  it("gates the Értékesítés articles on their page permissions and orders the section after Árlista", () => {
    const slugs = (perms: string[]) => getHelpArticlesForUser(perms).map((a) => a.slug);
    expect(slugs([])).not.toContain("ajanlatok");
    expect(slugs(["ertekesites:ajanlat:read"])).toContain("ajanlatok");
    expect(slugs([])).not.toContain("ajanlat-publikus-link");
    expect(slugs(["ertekesites:ajanlat:read"])).toContain("ajanlat-publikus-link");
    expect(slugs([])).not.toContain("ajanlat-felmeres");
    expect(slugs(["ertekesites:ajanlat:read"])).toContain("ajanlat-felmeres");
    expect(slugs(["ertekesites:ajanlat:read"])).not.toContain("ajanlat-varazslo");
    expect(slugs(["ertekesites:ajanlat:write"])).toContain("ajanlat-varazslo");
    expect(slugs(["ertekesites:ajanlat:read"])).not.toContain("szerzodesek");
    expect(slugs(["ertekesites:szerzodes:read"])).toContain("szerzodesek");
    expect(slugs(["ertekesites:megrendelo:read"])).toContain("megrendelolapok");
    expect(slugs(["ertekesites:szerzodes:read"])).not.toContain("megrendelolapok");
    const nevek = groupHelpArticlesBySection(
      getHelpArticlesForUser(["ertekesites:ajanlat:read", "arlista:termek:read"]),
    ).map((s) => s.name);
    expect(nevek.indexOf("Árlista")).toBeLessThan(nevek.indexOf("Értékesítés"));
    expect(nevek.indexOf("Értékesítés")).toBeLessThan(
      nevek.indexOf("Titoktár") === -1 ? 99 : nevek.indexOf("Titoktár"),
    );
  });

  it("gates the Szerviz articles on their page permissions and orders the section after Értékesítés", () => {
    const slugs = (perms: string[]) => getHelpArticlesForUser(perms).map((a) => a.slug);
    expect(slugs([])).not.toContain("szerviz-hibajegyek");
    expect(slugs(["szerviz:hibajegy:read"])).toContain("szerviz-hibajegyek");
    expect(slugs(["szerviz:hibajegy:read"])).not.toContain("szerviz-munkalapok");
    expect(slugs(["szerviz:munkalap:read"])).toContain("szerviz-munkalapok");
    expect(slugs(["szerviz:munkalap:read"])).not.toContain("szerviz-karbantartas");
    expect(slugs(["szerviz:karbantartas:read"])).toContain("szerviz-karbantartas");
    const nevek = groupHelpArticlesBySection(
      getHelpArticlesForUser(["szerviz:hibajegy:read", "ertekesites:ajanlat:read"]),
    ).map((s) => s.name);
    expect(nevek.indexOf("Értékesítés")).toBeLessThan(nevek.indexOf("Szerviz"));
  });

  it("gates the Bizonylatok articles on their page permissions and orders the section after Értékesítés", () => {
    const slugs = (perms: string[]) => getHelpArticlesForUser(perms).map((a) => a.slug);
    expect(slugs([])).not.toContain("szallitolevelek");
    expect(slugs(["bizonylat:szallitolevel:read"])).toContain("szallitolevelek");
    expect(slugs(["bizonylat:szallitolevel:read"])).not.toContain("szamlak");
    expect(slugs(["bizonylat:igazolas:read"])).toContain("teljesitesigazolasok");
    expect(slugs(["bizonylat:szamla:read"])).toContain("szamlak");
    expect(slugs(["bizonylat:jotallas:read"])).toContain("jotallasi-jegyek");
    expect(slugs(["bizonylat:szamla:read"])).not.toContain("jotallasi-jegyek");
    const nevek = groupHelpArticlesBySection(
      getHelpArticlesForUser(["bizonylat:szamla:read", "ertekesites:ajanlat:read"]),
    ).map((s) => s.name);
    expect(nevek.indexOf("Értékesítés")).toBeLessThan(nevek.indexOf("Bizonylatok"));
  });

  it("groups sections with Áttekintés first", () => {
    const sections = groupHelpArticlesBySection(
      getHelpArticlesForUser(["users:read", "roles:manage"]),
    );
    expect(sections.length).toBeGreaterThan(0);
    expect(sections[0]?.name).toBe("Áttekintés");
  });

  it("gates the Eszközök articles on eszkoz:eszkoz:read", () => {
    const nelkul = getHelpArticlesForUser([]);
    const jogosult = getHelpArticlesForUser(["eszkoz:eszkoz:read"]);
    for (const slug of ["eszkoz-lista", "eszkoz-adatlap"]) {
      expect(nelkul.some((a) => a.slug === slug)).toBe(false);
      expect(jogosult.some((a) => a.slug === slug)).toBe(true);
    }
    expect(groupHelpArticlesBySection(jogosult).some((s) => s.name === "Eszközök")).toBe(
      true,
    );
  });

  it("gates the Infrastruktúra articles on their page permissions", () => {
    const slugs = (perms: string[]) => getHelpArticlesForUser(perms).map((a) => a.slug);
    expect(slugs([])).not.toContain("infra-attekintes");
    expect(slugs(["infra:stack:read"])).toContain("infra-attekintes");
    expect(slugs(["infra:stack:read"])).toContain("infra-stackek");
    expect(slugs(["infra:stack:read"])).not.toContain("infra-oldalak");
    expect(slugs(["infra:oldal:read"])).toContain("infra-oldalak");
    expect(slugs(["infra:oldal:read"])).toContain("infra-oldal-adminok");
    expect(slugs(["infra:stack:read"])).not.toContain("infra-oldal-adminok");
    expect(slugs(["infra:integracio:read"])).toContain("infra-integraciok");
    expect(slugs(["infra:webhely:read"])).toContain("infra-webhelyek");
    expect(slugs(["infra:stack:read"])).not.toContain("infra-webhelyek");
    expect(slugs(["infra:sablon:read"])).toContain("infra-sablonok");
    expect(slugs(["infra:stack:read"])).toContain("infra-elozmenyek");
    expect(slugs(["infra:oldal:read"])).not.toContain("infra-elozmenyek");
    const sections = groupHelpArticlesBySection(
      getHelpArticlesForUser(["infra:stack:read"]),
    );
    expect(sections.some((s) => s.name === "Infrastruktúra")).toBe(true);
  });

  it("gates the Készlet articles on their page permissions", () => {
    const slugs = (perms: string[]) => getHelpArticlesForUser(perms).map((a) => a.slug);
    expect(slugs([])).not.toContain("keszlet-muszerfal");
    for (const slug of [
      "keszlet-muszerfal",
      "keszlet-lista",
      "keszlet-leltar",
      "keszlet-raktarhelyek",
    ]) {
      expect(slugs(["keszlet:keszlet:read"])).toContain(slug);
    }
    expect(slugs(["keszlet:keszlet:read"])).not.toContain("keszlet-bevetelezes");
    expect(slugs(["keszlet:keszlet:read"])).not.toContain("keszlet-rma");
    expect(slugs(["keszlet:bevetel:write"])).toContain("keszlet-bevetelezes");
    expect(slugs(["keszlet:rma:read"])).toContain("keszlet-rma");
    const sections = groupHelpArticlesBySection(
      getHelpArticlesForUser(["keszlet:keszlet:read"]),
    );
    expect(sections.some((s) => s.name === "Készlet")).toBe(true);
  });

  it("shows the Szerviz overview with any of the three read keys", () => {
    const slugs = (keys: string[]) => getHelpArticlesForUser(keys).map((a) => a.slug);
    for (const key of [
      "szerviz:hibajegy:read",
      "szerviz:munkalap:read",
      "szerviz:karbantartas:read",
    ]) {
      expect(slugs([key])).toContain("szerviz-attekintes");
    }
    expect(slugs([])).not.toContain("szerviz-attekintes");
  });

  it("shows the search and dashboard articles to every signed-in user", () => {
    const slugs = getHelpArticlesForUser([]).map((a) => a.slug);
    expect(slugs).toContain("kereses");
    expect(slugs).toContain("vezerlopult");
  });

  it("gates the feladat kategóriák and arculat articles on admin:access", () => {
    const slugs = (keys: string[]) => getHelpArticlesForUser(keys).map((a) => a.slug);
    expect(slugs(["admin:access"])).toEqual(
      expect.arrayContaining(["admin-feladat-kategoriak", "admin-arculat"]),
    );
    expect(slugs([])).not.toContain("admin-feladat-kategoriak");
    expect(getHelpArticleBySlug("admin-arculat", ["admin:access"])?.content).toContain(
      "Színek beállítása",
    );
  });

  it("documents the new table features and the separate notification settings page", () => {
    expect(getHelpArticleBySlug("tablazatok", [])?.content).toContain("Oszlopszélesség");
    expect(getHelpArticleBySlug("jelzesek", [])?.content).toContain(
      "/jelzesek/beallitasok",
    );
  });

  it("gates the incoming invoice article on its own permissions", () => {
    const slugs = (keys: string[]) => getHelpArticlesForUser(keys).map((a) => a.slug);
    expect(slugs(["bizonylat:bejovo:read"])).toContain("bejovo-szamlak");
    expect(slugs(["bizonylat:bejovo:beallitas"])).toContain("bejovo-szamlak");
    expect(slugs(["bizonylat:szamla:read"])).not.toContain("bejovo-szamlak");
  });

  it("gates the törzslisták article on admin:access", () => {
    const slugs = (keys: string[]) => getHelpArticlesForUser(keys).map((a) => a.slug);
    expect(slugs(["admin:access"])).toContain("admin-torzslistak");
    expect(slugs([])).not.toContain("admin-torzslistak");
  });
});
