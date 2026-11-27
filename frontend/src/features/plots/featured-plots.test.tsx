import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { FeaturedPlots } from "./FeaturedPlots";
const mock = vi.hoisted(() => ({
  items: [] as Record<string, unknown>[],
  loading: false,
  error: "",
  refresh: vi.fn(),
}));
vi.mock("@/lib/property-api", async (original) => ({
  ...(await original<typeof import("@/lib/property-api")>()),
  usePropertyResource: () => ({
    data: { items: mock.items },
    loading: mock.loading,
    error: mock.error,
    refresh: mock.refresh,
  }),
}));
beforeEach(() => {
  mock.items = [];
  mock.loading = false;
  mock.error = "";
  mock.refresh.mockClear();
});
afterEach(cleanup);
it("offers useful next steps without claiming plots are available when the catalogue is empty", () => {
  render(<FeaturedPlots />);
  expect(screen.getByRole("heading", { name: "No plots available right now" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Contact MIRAI" })).toHaveAttribute(
    "href",
    expect.stringContaining("mailto:"),
  );
  expect(screen.getByRole("link", { name: "How it works" })).toHaveAttribute(
    "href",
    "/how-it-works",
  );
  expect(screen.queryByText("Plots open now")).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Explore all plots" })).not.toBeInTheDocument();
});
it("uses the same empty state when none of the returned plots are available", () => {
  mock.items = [{ id: "reserved", availability: "Reserved" }];
  render(<FeaturedPlots />);
  expect(screen.getByText("No plots available right now")).toBeInTheDocument();
});
it("shows real listings when available and keeps connection errors distinct from an empty catalogue", () => {
  mock.items = [
    {
      id: "plot-1",
      code: "PLOT-001",
      title: "Available plot",
      availability: "Available",
      assets: [],
      price: 1000000,
      location: "Epe",
      state: "Lagos",
      size: 600,
    },
  ];
  const view = render(<FeaturedPlots />);
  expect(screen.getByText("Plots open now")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "View plot" })).toHaveAttribute(
    "href",
    "/plots/PLOT-001",
  );
  mock.items = [];
  mock.error = "Network unavailable";
  view.rerender(<FeaturedPlots />);
  expect(screen.getByRole("alert")).toHaveTextContent("We couldn’t load the listings");
  expect(screen.queryByText("No plots available right now")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(mock.refresh).toHaveBeenCalledOnce();
});
