import { describe, expect, it } from "vitest";
import { imageRegistryHost, PortainerClient, registryHost } from "../portainer/client";
import { mockFetchSequence } from "./test-utils";

const client = new PortainerClient({
  baseUrl: "https://portainer.test",
  apiKey: "key",
  endpointId: 1,
});

describe("PortainerClient", () => {
  it("createStackStandalone returns id and webhook id", async () => {
    mockFetchSequence([
      {
        status: 200,
        json: { Id: 7, Name: "partner-example", AutoUpdate: { Webhook: "wh-uuid" } },
      },
    ]);
    const result = await client.createStackStandalone(
      "partner-example",
      "services:\n  app: {}\n",
      [{ name: "IMAGE_TAG", value: "abc123" }],
    );
    expect(result).toEqual({ id: 7, webhookId: "wh-uuid" });
  });

  it("listStacks parses an array of stacks", async () => {
    mockFetchSequence([
      {
        status: 200,
        json: [
          { Id: 1, Name: "a" },
          { Id: 2, Name: "b" },
        ],
      },
    ]);
    const stacks = await client.listStacks();
    expect(stacks).toHaveLength(2);
  });

  it("pullImage names the matching Portainer registry in X-Registry-Auth", async () => {
    const fetchMock = mockFetchSequence([
      { status: 200, json: [{ Id: 2, Name: "ghcr", URL: "ghcr.io" }] },
      { status: 200 },
    ]);
    await client.pullImage("ghcr.io/tomkoooo/recplus/erp:main");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect(url).toContain(
      "/images/create?fromImage=ghcr.io%2Ftomkoooo%2Frecplus%2Ferp&tag=main",
    );
    const auth = (init.headers as Record<string, string>)["X-Registry-Auth"]!;
    expect(JSON.parse(Buffer.from(auth, "base64").toString())).toEqual({ registryId: 2 });
  });

  it("pullImage sends no registry auth for an image without a configured registry", async () => {
    const fetchMock = mockFetchSequence([
      { status: 200, json: [{ Id: 2, Name: "ghcr", URL: "ghcr.io" }] },
      { status: 200 },
    ]);
    await client.pullImage("nginx:1.27");
    const [, init] = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>)["X-Registry-Auth"]).toBeUndefined();
  });

  it("imageRegistryHost / registryHost normalise hosts", () => {
    expect(imageRegistryHost("ghcr.io/a/b")).toBe("ghcr.io");
    expect(imageRegistryHost("library/nginx")).toBe("docker.io");
    expect(imageRegistryHost("nginx")).toBe("docker.io");
    expect(imageRegistryHost("localhost:5000/x")).toBe("localhost:5000");
    expect(registryHost("https://GHCR.io/")).toBe("ghcr.io");
    expect(registryHost("index.docker.io")).toBe("docker.io");
  });

  it("triggerWebhook posts without retry", async () => {
    const fetchMock = mockFetchSequence([{ status: 200 }]);
    await client.triggerWebhook("wh-uuid");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
