import { beforeEach, describe, expect, it, vi } from "vitest";

const sync = vi.hoisted(() => vi.fn());
vi.mock("@/lib/core-bootstrap", () => ({ ensureCoreBootstrapped: vi.fn() }));
vi.mock("@/lib/oldal-adminok", () => ({ szinkronizalOldalAdminok: sync }));

import { POST } from "./route";

const TOKEN = "t".repeat(32);
const partnerId = "a".repeat(24);
const call = (token: string, body: unknown) =>
  POST(
    new Request("http://erp/api/internal/oldal-admin-sync", {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }),
  );

describe("POST /api/internal/oldal-admin-sync", () => {
  beforeEach(() => {
    process.env.PORTAL_SYNC_TOKEN = TOKEN;
    sync.mockReset().mockResolvedValue({ beallitva: true, hibak: [] });
  });

  it("does not exist without a strong token, and refuses a wrong one", async () => {
    process.env.PORTAL_SYNC_TOKEN = "short";
    expect((await call("short", { partnerId })).status).toBe(404);
    process.env.PORTAL_SYNC_TOKEN = TOKEN;
    expect((await call("x".repeat(32), { partnerId })).status).toBe(401);
    expect(sync).not.toHaveBeenCalled();
  });

  it("syncs exactly one partner, never everything", async () => {
    expect((await call(TOKEN, {})).status).toBe(422);
    expect((await call(TOKEN, { partnerId: { $ne: null } })).status).toBe(422);
    const r = await call(TOKEN, { partnerId });
    expect(await r.json()).toEqual({ ok: true });
    expect(sync.mock.calls).toEqual([[{ partnerId }, "portal"]]);
  });
});
