import { describe, expect, it } from "vitest";
import { keresztnev } from "./nev";

describe("keresztnev", () => {
  it('takes the second token of "Vezetéknév Keresztnév"', () => {
    expect(keresztnev("Kovács Anna")).toBe("Anna");
  });
  it("keeps every given name after the family name", () => {
    expect(keresztnev("Kovács Anna Mária")).toBe("Anna Mária");
  });
  it("skips a leading dr. title", () => {
    expect(keresztnev("Dr. Nagy Béla")).toBe("Béla");
    expect(keresztnev("dr Nagy Béla")).toBe("Béla");
  });
  it("falls back to the only token, and to an empty string", () => {
    expect(keresztnev("Admin")).toBe("Admin");
    expect(keresztnev("  ")).toBe("");
    expect(keresztnev(undefined)).toBe("");
  });
});
