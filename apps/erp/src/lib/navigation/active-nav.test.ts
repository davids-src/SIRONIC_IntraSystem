import { describe, expect, it } from "vitest";
import { isNavChildActive, isNavItemActive, resolveActiveNavHref } from "./active-nav";

const inventoryHrefs = [
  "/inventory/dashboard",
  "/inventory",
  "/inventory/builds",
  "/inventory/categories",
  "/inventory/suppliers",
];

describe("resolveActiveNavHref", () => {
  it("prefers the longest matching href", () => {
    expect(resolveActiveNavHref("/inventory/builds", inventoryHrefs)).toBe(
      "/inventory/builds",
    );
    expect(resolveActiveNavHref("/inventory/builds/new", inventoryHrefs)).toBe(
      "/inventory/builds",
    );
    expect(resolveActiveNavHref("/inventory/dashboard", inventoryHrefs)).toBe(
      "/inventory/dashboard",
    );
    expect(resolveActiveNavHref("/inventory/100003301", inventoryHrefs)).toBe(
      "/inventory",
    );
    expect(resolveActiveNavHref("/inventory", inventoryHrefs)).toBe("/inventory");
  });

  it("returns null when nothing matches", () => {
    expect(resolveActiveNavHref("/logistics", inventoryHrefs)).toBeNull();
  });
});

describe("isNavItemActive", () => {
  it("marks only one sibling active at a time", () => {
    const pathname = "/inventory/builds";
    expect(isNavItemActive(pathname, "/inventory/builds", inventoryHrefs)).toBe(true);
    expect(isNavItemActive(pathname, "/inventory", inventoryHrefs)).toBe(false);
    expect(isNavItemActive(pathname, "/inventory/dashboard", inventoryHrefs)).toBe(false);
  });
});

describe("isNavChildActive", () => {
  const q = (s: string) => new URLSearchParams(s);
  const href = "/vallalkozas/szerzodesek?f.kategoria=megrendeloi";

  it("matches the path and the filter param, ignoring other params", () => {
    expect(
      isNavChildActive(
        "/vallalkozas/szerzodesek",
        q("page=2&f.kategoria=megrendeloi"),
        href,
      ),
    ).toBe(true);
  });
  it("does not match another category or no filter", () => {
    expect(
      isNavChildActive("/vallalkozas/szerzodesek", q("f.kategoria=egyeb"), href),
    ).toBe(false);
    expect(isNavChildActive("/vallalkozas/szerzodesek", q(""), href)).toBe(false);
  });
  it("does not match another path", () => {
    expect(
      isNavChildActive("/vallalkozas/ajanlatok", q("f.kategoria=megrendeloi"), href),
    ).toBe(false);
  });
});
