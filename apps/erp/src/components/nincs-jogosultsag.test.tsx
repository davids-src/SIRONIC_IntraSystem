import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next-auth/react", () => ({ signOut: vi.fn() }));

import { NincsJogosultsag } from "./nincs-jogosultsag";

describe("NincsJogosultsag", () => {
  it("offers sign-out and who is signed in when a session exists", () => {
    const html = renderToStaticMarkup(<NincsJogosultsag email="a@b.hu" />);
    expect(html).toContain("a@b.hu");
    expect(html).toContain("Kijelentkezés");
    expect(html).toContain("Vissza a főoldalra");
  });

  it("has no sign-out for an anonymous visitor", () => {
    const html = renderToStaticMarkup(<NincsJogosultsag />);
    expect(html).not.toContain("Kijelentkezés");
    expect(html).toContain("Vissza a főoldalra");
  });
});
