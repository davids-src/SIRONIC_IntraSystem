// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { connectDB, User } from "@erp/db-core";
import { szervizApi } from "@erp/szerviz";
import { DASHBOARD_PROVIDERS, loadDashboard, modulSzekciok } from "./dashboard";

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 120_000 } });
  process.env.MONGODB_URI = mongo.getUri();
  process.env.MONGODB_DB_NAME = "sironic_erp_dashboard";
  await connectDB();
}, 120_000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

const ALL = [...new Set(DASHBOARD_PROVIDERS.flatMap((p) => [p.permission].flat()))];

describe("vezérlőpult szolgáltatók", () => {
  it("jogosultság nélkül semmit nem mutat", async () => {
    const d = await loadDashboard({ userId: "u", permissions: [] });
    expect(d).toEqual({ tiles: [], activity: [], figyelmeztetesek: [] });
  });

  it("minden modul csempét ad a saját olvasási jogával, és csak azzal", async () => {
    for (const p of DASHBOARD_PROVIDERS) {
      const d = await loadDashboard({
        userId: "u",
        permissions: [p.permission].flat(),
      });
      expect(d.tiles.length, String(p.permission)).toBeGreaterThan(0);
    }
    const mind = await loadDashboard({ userId: "u", permissions: ALL });
    const cimkek = mind.tiles.map((t) => t.label);
    expect(new Set(cimkek).size).toBe(cimkek.length);
    expect(cimkek).toEqual(
      expect.arrayContaining(["Partnerek", "Nyitott hibajegyek", "Lejárt számlák"]),
    );
  });

  it("modulonként egy szekció, a legsürgősebb elöl", () => {
    const tile = (label: string, tone?: "danger" | "warning") => ({
      label,
      value: 1,
      icon: "alert" as const,
      tone,
    });
    const m = (key: string) => ({ key, title: key, href: `/${key}` });
    const sz = modulSzekciok([
      { ...tile("a"), modul: m("nyugodt") },
      { ...tile("b"), modul: m("surgos") },
      { ...tile("c", "danger"), modul: m("surgos") },
      { ...tile("d", "warning"), modul: m("figyelem") },
    ]);
    expect(sz.map((x) => [x.key, x.tone])).toEqual([
      ["surgos", "danger"],
      ["figyelem", "warning"],
      ["nyugodt", "neutral"],
    ]);
    expect(sz[0]!.tiles.map((t) => t.label)).toEqual(["c", "b"]);
  });

  it("a tevékenység a státuszváltásból jön", async () => {
    const u = await User.create({
      email: "d@x.hu",
      name: "D",
      passwordHash: "x",
      isActive: true,
    } as never);
    const r = await szervizApi.createHibajegy(
      {
        targy: "Nem működik",
        leiras: "Leírás",
        partnerId: "pA",
        forras: "telefon",
        kategoria: "Általános",
        prioritas: "kozepes",
      } as never,
      { partnerNev: "Partner pA" },
      { id: String(u._id), nev: "D" },
    );
    expect(r.ok).toBe(true);

    const olvas = await loadDashboard({
      userId: String(u._id),
      permissions: ["szerviz:hibajegy:read"],
    });
    expect(olvas.activity).toHaveLength(1);
    expect(olvas.activity[0]).toMatchObject({
      module: "szerviz",
      changedBy: String(u._id),
    });
  });
});
