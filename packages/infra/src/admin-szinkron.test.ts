import { describe, expect, it } from "vitest";
import { stackValtozok } from "./admin-szinkron-api";

describe("stackValtozok", () => {
  it("reads the token from the stack env or the compose file", () => {
    const compose = `
services:
  web:
    environment:
      SIRONIC_PROVISION_TOKEN: \${TOKEN}
      DEPLOYMENT_ID: \${DEPLOY:-fallback}
  db:
    environment:
      - PLAIN=literal
`;
    expect(stackValtozok([{ name: "TOKEN", value: "t-1" }], compose)).toMatchObject({
      SIRONIC_PROVISION_TOKEN: "t-1",
      DEPLOYMENT_ID: "fallback",
      PLAIN: "literal",
    });
  });
});
