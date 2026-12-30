import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import Library from "./Library";
import type { Purchase } from "@/lib/purchase-api";
const state = vi.hoisted(() => ({ purchase: null as Purchase | null, paths: [] as string[] }));
vi.mock("@/lib/property-api", async (original) => ({
  ...(await original<typeof import("@/lib/property-api")>()),
  usePropertyResource: (path: string) => {
    state.paths.push(path);
    return { data: path === "/purchases" ? { items: state.purchase ? [state.purchase] : [], total: state.purchase ? 1 : 0 }
      : path === "/co-ownership/summary" ? { active: 0, allocated: 0 } : { items: [] },
      loading: false, error: "", refresh: vi.fn() };
  },
}));
afterEach(() => { cleanup(); state.purchase = null; state.paths = []; });
describe("Land Voucher", () => {
  it("shows a discovery link for a new buyer without requesting reservations", () => {
    render(<Library />);
    expect(screen.getByText("Your land purchases will appear here.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Explore plots" })).toHaveAttribute("href", "/dashboard/explore");
    expect(state.paths.some((path) => path.includes("reservations"))).toBe(false);
  });
  it("filters purchase records and clears the search", () => {
    state.purchase = { id: "p", plan: "12mo", stage: "Payment", paid: 0, total: 118,
      allocatedAt: null, document: null, instalments: [], plot: { code: "TEST-001", title: "Epe plot", location: "Epe", state: "Lagos" } };
    render(<Library />);
    fireEvent.change(screen.getByLabelText("Search library"), { target: { value: "missing" } });
    expect(screen.getByText("No purchases match these filters.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("link", { name: /Open record/ })).toHaveAttribute("href", "/dashboard/plots/TEST-001");
  });
});
