import { describe, expect, it } from "vitest";
import { hataridoJelzes } from "./sorjelzesek";

const most = new Date(2026, 4, 10, 15, 0);

describe("hataridoJelzes", () => {
  it("is red after the day, amber on the last three days, silent before", () => {
    expect(hataridoJelzes(new Date(2026, 4, 9), "A határidő", most)).toEqual([
      { tone: "danger", message: "A határidő lejárt" },
    ]);
    expect(hataridoJelzes(new Date(2026, 4, 10), "A határidő", most)[0]?.message).toBe(
      "A határidő ma jár le",
    );
    expect(hataridoJelzes(new Date(2026, 4, 13), "A határidő", most)[0]?.tone).toBe(
      "warning",
    );
    expect(hataridoJelzes(new Date(2026, 4, 14), "A határidő", most)).toEqual([]);
    expect(hataridoJelzes(undefined, "A határidő", most)).toEqual([]);
  });
});
