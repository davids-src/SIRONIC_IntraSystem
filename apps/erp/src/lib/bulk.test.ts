import { describe, expect, it } from "vitest";
import { BULK_MAX, runBulk } from "./bulk";

describe("runBulk", () => {
  it("counts every row that went through", async () => {
    const seen: string[] = [];
    const r = await runBulk(["a", "b", "a"], async (k) => {
      seen.push(k);
      return { ok: true };
    });
    expect(r).toMatchObject({ ok: true, db: 2 });
    expect(seen).toEqual(["a", "b"]);
  });

  it("reports a partial run with the first failure", async () => {
    const r = await runBulk(["a", "b", "c"], async (k) =>
      k === "a" ? { ok: true } : { ok: false, message: "Nincs jogosultság" },
    );
    expect(r.ok).toBe(true);
    expect(r.db).toBe(1);
    expect(r.message).toContain("2 nem sikerült: Nincs jogosultság");
  });

  it("is not ok when nothing went through, also on a thrown error", async () => {
    const r = await runBulk(["a"], async () => {
      throw new Error("boom");
    });
    expect(r).toMatchObject({ ok: false, db: 0 });
    expect(r.message).toContain("boom");
  });

  it("rejects an empty or oversized selection without calling the step", async () => {
    let calls = 0;
    const step = async () => {
      calls++;
      return { ok: true };
    };
    expect((await runBulk([], step)).ok).toBe(false);
    const many = Array.from({ length: BULK_MAX + 1 }, (_, i) => String(i));
    expect((await runBulk(many, step)).ok).toBe(false);
    expect(calls).toBe(0);
  });
});
