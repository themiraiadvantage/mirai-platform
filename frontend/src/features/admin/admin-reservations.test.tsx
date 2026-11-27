import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { LiveAdminReservations } from "./LiveAdminReservations";

const mocks = vi.hoisted(() => ({ refresh: vi.fn(), paginated: false }));
vi.mock("@/lib/session", () => ({ useSession: () => ({ id: "staff", name: "Admin" }) }));
vi.mock("@/components/mirai/BuyerNotifications", () => ({
  useBuyerNotifications: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/lib/property-api", async (original) => ({
  ...(await original<typeof import("@/lib/property-api")>()),
  usePropertyResource: (path: string) => ({
    data: path.startsWith("/admin/catalogue-access")
      ? {
          items: [
            {
              id: "annual-1",
              reference: "MIRAI-ACCESS-123",
              amount: 30000,
              status: "SUCCESS",
              paidAt: "2026-11-22T10:00:00Z",
              createdAt: "2026-11-22T10:00:00Z",
              expiresAt: "2027-11-22T10:00:00Z",
              buyer: {
                name: "Test Buyer",
                email: path.includes("cursor=") ? "second@example.com" : "buyer@example.com",
              },
            },
          ],
          total: mocks.paginated ? 11 : 1,
          paid: 30000,
          active: 1,
          nextCursor: mocks.paginated && !path.includes("cursor=") ? "annual-1" : null,
        }
      : { items: [], total: 0, stats: { confirmed: 0, active: 0 }, nextCursor: null },
    loading: false,
    error: "",
    refresh: mocks.refresh,
  }),
}));
afterEach(() => {
  cleanup();
  mocks.refresh.mockClear();
  mocks.paginated = false;
});

describe("admin reservation records", () => {
  it("opens annual access records and shows the paid buyer with the correct totals", () => {
    render(<LiveAdminReservations />);
    expect(screen.getByRole("heading", { name: "Annual catalogue access" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Plot purchases" })).not.toBeInTheDocument();
    expect(screen.getByText("buyer@example.com", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Confirmed annual access payments")).toBeInTheDocument();
    expect(screen.getByText("Active buyer access")).toBeInTheDocument();
    expect(screen.getAllByText(/₦30,000/).length).toBeGreaterThan(0);
    expect(screen.queryByText("No reservations in this view")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("pages forward and back through annual access records", () => {
    mocks.paginated = true;
    render(<LiveAdminReservations />);
    const table = screen.getByRole("table", { name: "Annual access payments" });
    expect(within(table).getByRole("columnheader", { name: "Buyer" })).toBeInTheDocument();
    const pagination = screen.getByRole("navigation", { name: "Annual access pagination" });
    expect(within(pagination).getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(within(pagination).getByRole("button", { name: "Next" }));
    expect(screen.getByText("second@example.com")).toBeInTheDocument();
    expect(within(pagination).getByText(/Page 2 of 2/)).toBeInTheDocument();
    expect(within(pagination).getByRole("button", { name: "Next" })).toBeDisabled();
    fireEvent.click(within(pagination).getByRole("button", { name: "Previous" }));
    expect(screen.getByText("buyer@example.com")).toBeInTheDocument();
  });

  it("uses separate tables for annual and purchase payments in admin payments", () => {
    render(<LiveAdminReservations payments />);
    expect(screen.getByRole("table", { name: "Annual access payments" })).toBeInTheDocument();
    const purchases = screen.getByRole("table", { name: "Instalments and co-ownership payments" });
    expect(within(purchases).getByRole("columnheader", { name: "Buyer" })).toBeInTheDocument();
    expect(within(purchases).getByRole("columnheader", { name: "Payment" })).toBeInTheDocument();
    expect(
      within(purchases).queryByRole("columnheader", { name: "Reference" }),
    ).not.toBeInTheDocument();
  });
});
