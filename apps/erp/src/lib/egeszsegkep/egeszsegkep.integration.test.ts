// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { connectDB } from "@erp/db-core";
import { penzugyApi } from "@erp/penzugy";
import { ertesitEgeszseg } from "./ertesites";
import type { EgeszsegTetel } from "./szabalyok";

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 120_000 } });
  process.env.MONGODB_URI = mongo.getUri();
  process.env.MONGODB_DB_NAME = "sironic_erp_egeszsegkep";
  await connectDB();
  await mongoose.connection.syncIndexes();
}, 120_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

const tetel = (o: Partial<EgeszsegTetel>): EgeszsegTetel => ({
  kulcs: "eg:projektHatarido:p1",
  modul: "projekt",
  szabaly: "projektHatarido",
  tone: "danger",
  cim: "Lejárt projekt határidő: PRJ-1",
  szoveg: "…",
  href: "/projekt/p1",
  napok: 3,
  felelosId: "felelos",
  ...o,
});

describe("health check notifications", () => {
  it("sends a red row once to its assignee and leaves the finance keys alone", async () => {
    // A finance warning already announced must survive the health check's bookkeeping.
    expect(await penzugyApi.ujJelzesek(["hiany:HUF:most"])).toEqual(["hiany:HUF:most"]);
    const kuld = vi.fn(async () => {});
    const lista = [
      tetel({}),
      tetel({ kulcs: "eg:projektMozgas:p2", szabaly: "projektMozgas", tone: "warning" }),
    ];
    const d = { tetelek: async () => lista, penzugyesek: async () => ["penzugy"], kuld };
    expect(await ertesitEgeszseg(d)).toEqual({ uj: 1, cimzett: 1 });
    expect(kuld).toHaveBeenCalledWith(
      ["felelos"],
      expect.objectContaining({ url: "/projekt/p1" }),
    );
    expect(await ertesitEgeszseg(d)).toEqual({ uj: 0, cimzett: 0 });
    expect(kuld).toHaveBeenCalledTimes(1);
    expect(await penzugyApi.ujJelzesek(["hiany:HUF:most"])).toEqual([]);
  });

  it("falls back to the finance recipients and waits while there is nobody", async () => {
    const kuld = vi.fn(async () => {});
    const arva = tetel({ kulcs: "eg:projektSzamlazatlan:p3", felelosId: undefined });
    const nincs = { tetelek: async () => [arva], penzugyesek: async () => [], kuld };
    expect(await ertesitEgeszseg(nincs)).toEqual({ uj: 0, cimzett: 0 });
    expect(
      await ertesitEgeszseg({ ...nincs, penzugyesek: async () => ["penzugy"] }),
    ).toEqual({ uj: 1, cimzett: 1 });
    expect(kuld).toHaveBeenCalledWith(["penzugy"], expect.anything());
  });
});
