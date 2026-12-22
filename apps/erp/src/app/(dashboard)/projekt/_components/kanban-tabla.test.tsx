// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KanbanTabla } from "./kanban-tabla";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const OSZLOPOK = [
  { kulcs: "a", cimke: "Első", tone: "neutral" },
  { kulcs: "b", cimke: "Második", tone: "info" },
] as const;

function tabla(mozgathato: boolean) {
  const onAthelyez = vi.fn(async () => ({ success: true }));
  render(
    <KanbanTabla
      oszlopok={[...OSZLOPOK]}
      elemek={[{ id: "1", oszlop: "a" as "a" | "b" }]}
      oszlopa={(e) => e.oszlop}
      mozgathato={() => mozgathato}
      onAthelyez={onAthelyez}
      kartya={() => <span>Kártya</span>}
    />,
  );
  const dataTransfer = { setData: vi.fn(), effectAllowed: "" };
  const huzd = (cel: string) => {
    fireEvent.dragStart(screen.getByText("Kártya"), { dataTransfer });
    fireEvent.drop(screen.getByRole("region", { name: cel }), { dataTransfer });
  };
  return { onAthelyez, huzd };
}

describe("KanbanTabla", () => {
  afterEach(cleanup);

  it("reports a card dropped on another column", async () => {
    const { onAthelyez, huzd } = tabla(true);
    huzd("Második");
    await waitFor(() =>
      expect(onAthelyez).toHaveBeenCalledWith({ id: "1", oszlop: "a" }, "b"),
    );
  });

  it("ignores a drop on its own column and a locked card", () => {
    const own = tabla(true);
    own.huzd("Első");
    expect(own.onAthelyez).not.toHaveBeenCalled();
    cleanup();
    const locked = tabla(false);
    locked.huzd("Második");
    expect(locked.onAthelyez).not.toHaveBeenCalled();
  });
});
