import { describe, expect, it } from "vitest";
import { parseDataTableQuery } from "@erp/ui";
import { szuroUrl } from "./szuro-url";

describe("szuroUrl", () => {
  it("returns the bare list without filters", () => {
    expect(szuroUrl("/projekt")).toBe("/projekt");
    expect(szuroUrl("/projekt", { a: undefined, b: null })).toBe("/projekt");
  });

  it("encodes single values with the f. prefix and resets the page", () => {
    expect(szuroUrl("/partner", { szerepek: "Alvállalkozó" })).toBe(
      "/partner?page=1&f.szerepek=Alv%C3%A1llalkoz%C3%B3",
    );
  });

  it("repeats the parameter for lists and keeps falsy-but-set values", () => {
    expect(szuroUrl("/x", { allapot: ["a", "b"], hatarozatlan: false, db: 0 })).toBe(
      "/x?page=1&f.allapot=a&f.allapot=b&f.hatarozatlan=false&f.db=0",
    );
  });

  it("round-trips through parseDataTableQuery", () => {
    const url = new URL(
      szuroUrl("/x", { allapot: ["beerkezett", "dontesre_var"], munkanem: "Út & híd" }),
      "http://x",
    );
    expect(parseDataTableQuery(url.searchParams).filters).toEqual({
      allapot: ["beerkezett", "dontesre_var"],
      munkanem: "Út & híd",
    });
  });
});
