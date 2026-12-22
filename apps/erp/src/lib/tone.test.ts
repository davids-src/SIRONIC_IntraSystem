import { describe, expect, it } from "vitest";
import { sortByTone, worstTone } from "./tone";

describe("tónus-sorrend", () => {
  it("piros, sárga, kék, zöld, semleges; azonos tónuson belül marad a sorrend", () => {
    const sor = sortByTone([
      { n: 1, tone: undefined },
      { n: 2, tone: "success" as const },
      { n: 3, tone: "danger" as const },
      { n: 4, tone: "info" as const },
      { n: 5, tone: "warning" as const },
      { n: 6, tone: "danger" as const },
    ]);
    expect(sor.map((x) => x.n)).toEqual([3, 6, 5, 4, 2, 1]);
  });

  it("a csoport tónusa a legsürgősebb elemé", () => {
    expect(worstTone([{ tone: "success" }, { tone: "warning" }, {}])).toBe("warning");
    expect(worstTone([])).toBe("neutral");
  });
});
