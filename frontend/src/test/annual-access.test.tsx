import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AnnualAccessGate } from "@/features/plots/AnnualAccess";
import type { CatalogueAccess } from "@/lib/catalogue-access";

const mocks = vi.hoisted(() => ({
  session: { id: "buyer", name: "Buyer" } as {
    id: string;
    name: string;
    staffRole?: string;
  } | null,
  data: null as CatalogueAccess | null,
  error: "",
  post: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ useSession: () => mocks.session }));
vi.mock("@/lib/property-api", async (original) => ({
  ...(await original<typeof import("@/lib/property-api")>()),
  post: (...args: unknown[]) => mocks.post(...args),
  usePropertyResource: (path: string) => ({
    data: path === "/manual-payments/pass" ? { id: "pass-1", instalments: [] } : mocks.data,
    loading: false,
    error: mocks.error,
    refresh: mocks.refresh,
  }),
}));
beforeEach(() => {
  mocks.session = { id: "buyer", name: "Buyer" };
  mocks.data = {
    active: false,
    amount: 30000,
    months: 12,
    termsVersion: "annual-catalogue-v1",
    startsAt: null,
    expiresAt: null,
  };
  mocks.error = "";
  mocks.post.mockReset();
  mocks.refresh.mockReset();
});
afterEach(cleanup);
describe("annual catalogue access", () => {
  it("keeps plot details hidden until the buyer has active access", () => {
    render(
      <AnnualAccessGate>
        <p>Private plot details</p>
      </AnnualAccessGate>,
    );
    expect(screen.queryByText("Private plot details")).not.toBeInTheDocument();
    expect(screen.getByText("₦30,000")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Create Mirai Pass schedule/ })).toBeDisabled();
    expect(screen.queryByText(/reserve this plot/i)).not.toBeInTheDocument();
  });
  it("requires consent and sends a single annual payment intent without a plot or client amount", async () => {
    mocks.post.mockResolvedValue({ active: true, authorizationUrl: null });
    render(
      <AnnualAccessGate>
        <p>Private plot details</p>
      </AnnualAccessGate>,
    );
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Create Mirai Pass schedule/ }));
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled());
    expect(mocks.post).toHaveBeenCalledWith("/manual-payments/pass", {


    });
  });
  it("shows the catalogue only while access is active", () => {
    mocks.data!.active = true;
    const view = render(
      <AnnualAccessGate>
        <p>Private plot details</p>
      </AnnualAccessGate>,
    );
    expect(screen.getByText("Private plot details")).toBeInTheDocument();
    mocks.data = { ...mocks.data!, active: false };
    view.rerender(
      <AnnualAccessGate>
        <p>Private plot details</p>
      </AnnualAccessGate>,
    );
    expect(screen.queryByText("Private plot details")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Create Mirai Pass schedule/ })).toBeInTheDocument();
  });
  it("directs visitors to sign in and handles an access check failure", () => {
    mocks.session = null;
    const view = render(
      <AnnualAccessGate>
        <p>Private plot details</p>
      </AnnualAccessGate>,
    );
    expect(screen.getByRole("link", { name: "Sign in to get access" })).toHaveAttribute(
      "href",
      "/sign-in?redirect=%2Fdashboard%2Fexplore",
    );
    mocks.session = { id: "buyer", name: "Buyer" };
    mocks.error = "Could not check your access";
    view.rerender(
      <AnnualAccessGate>
        <p>Private plot details</p>
      </AnnualAccessGate>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(mocks.error);
    expect(screen.queryByRole("button", { name: /Create Mirai Pass schedule/ })).not.toBeInTheDocument();
  });
});
