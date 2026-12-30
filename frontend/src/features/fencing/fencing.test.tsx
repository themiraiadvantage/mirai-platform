import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { FencingWorkspace, type FencingRequest } from "./FencingWorkspace";
const mocks = vi.hoisted(() => ({ post: vi.fn(), refresh: vi.fn(), standalone: false }));
const row: FencingRequest = {
  id: "request-1",
  plot: { id: "plot-1", code: "PLOT-001", title: "My plot", location: "Epe" },
  siteLocation: "",
  buyer: { name: "Buyer", email: "buyer@example.com" },
  service: "BOTH",
  notes: "Add a visible tag.",
  scope: "Fence perimeter and tag entrance",
  status: "QUOTED",
  base: 100000,
  buffer: 30000,
  markup: 23400,
  total: 153400,
  version: 2,
  createdAt: "2026-11-24T10:00:00Z",
  acceptedAt: null,
};
vi.mock("@/lib/property-api", async (original) => ({
  ...(await original<typeof import("@/lib/property-api")>()),
  post: (...args: unknown[]) => mocks.post(...args),
  usePropertyResource: () => ({
    data: {
      items: [mocks.standalone ? { ...row, plot: null, siteLocation: "Lekki site" } : row],
      total: 1,
      nextCursor: null,
    },
    loading: false,
    error: "",
    refresh: mocks.refresh,
  }),
}));
beforeEach(() => {
  mocks.post.mockReset().mockResolvedValue(row);
  mocks.refresh.mockClear();
  mocks.standalone = false;
});
afterEach(cleanup);
it("lets buyers request a service without a plot or site location", async () => {
  render(<FencingWorkspace />);
  expect(screen.queryByRole("combobox", { name: /Plot/ })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Request quote" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Request quote" }));
  await waitFor(() =>
    expect(mocks.post).toHaveBeenCalledWith("/fencing-tagging", {
      siteLocation: "",
      service: "BOTH",
      notes: "",
    }),
  );
});
it("displays standalone requests in the admin view and saves optional site details", async () => {
  mocks.standalone = true;
  const view = render(<FencingWorkspace admin />);
  expect(screen.getByText("Lekki site")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Manage request" }));
  expect(within(screen.getByRole("dialog", { name: "Manage request" })).getAllByText(/153,400/).length).toBeGreaterThan(0);
  view.unmount();
  render(<FencingWorkspace />);
  fireEvent.change(screen.getByRole("textbox", { name: /Site location/ }), {
    target: { value: "Near the main road" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Request quote" }));
  await waitFor(() =>
    expect(mocks.post).toHaveBeenCalledWith("/fencing-tagging", {
      siteLocation: "Near the main road",
      service: "BOTH",
      notes: "",
    }),
  );
});
it("shows the total including 30% and requires explicit buyer approval", async () => {
  render(<FencingWorkspace />);
  fireEvent.click(screen.getByRole("button", { name: "View request" }));
  expect(screen.getByRole("dialog", { name: "Request details" })).toBeInTheDocument();
  const details = within(screen.getByRole("dialog", { name: "Request details" }));
  expect(details.getAllByText(/153,400/).length).toBeGreaterThan(0);
  expect(details.getByText(/130,000/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Approve quote" })).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Approve quote" }));
  await waitFor(() =>
    expect(mocks.post).toHaveBeenCalledWith("/fencing-tagging/request-1", {
      action: "accept",
      version: 2,
    }),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});
it("lets a buyer close request details without changing the request", () => {
  render(<FencingWorkspace />);
  fireEvent.click(screen.getByRole("button", { name: "View request" }));
  const popup = within(screen.getByRole("dialog", { name: "Request details" }));
  expect(popup.getByText("Your notes")).toBeInTheDocument();
  expect(popup.queryByText("buyer@example.com")).not.toBeInTheDocument();
  fireEvent.click(popup.getByRole("button", { name: "Close request" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(mocks.post).not.toHaveBeenCalled();
});
it("sends the admin base quote and scope while the backend controls the buffer", async () => {
  render(<FencingWorkspace admin />);
  fireEvent.click(screen.getByRole("button", { name: "Manage request" }));
  fireEvent.change(screen.getByRole("spinbutton", { name: /Base quote/ }), {
    target: { value: "200000" },
  });
  expect(screen.getByText(/306,800/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Update quote" }));
  await waitFor(() =>
    expect(mocks.post).toHaveBeenCalledWith("/admin/fencing-tagging/request-1", {
      action: "quote",
      version: 2,
      amount: 200000,
      scope: row.scope,
    }),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});
it("opens management in a popup and closes it without sending changes", () => {
  render(<FencingWorkspace admin />);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Manage request" }));
  const popup = within(screen.getByRole("dialog", { name: "Manage request" }));
  expect(popup.getByText("buyer@example.com")).toBeInTheDocument();
  expect(popup.getByText("Add a visible tag.")).toBeInTheDocument();
  expect(popup.getByRole("spinbutton", { name: /Base quote/ })).toBeInTheDocument();
  fireEvent.click(popup.getByRole("button", { name: "Close request" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(mocks.post).not.toHaveBeenCalled();
});
it("keeps the popup and quote values open when saving fails", async () => {
  mocks.post.mockRejectedValueOnce(new Error("Unable to save quote"));
  render(<FencingWorkspace admin />);
  fireEvent.click(screen.getByRole("button", { name: "Manage request" }));
  const popup = within(screen.getByRole("dialog"));
  fireEvent.change(popup.getByRole("spinbutton", { name: /Base quote/ }), {
    target: { value: "200000" },
  });
  fireEvent.click(popup.getByRole("button", { name: "Update quote" }));
  expect(await popup.findByRole("alert")).toHaveTextContent("Unable to save quote");
  expect(popup.getByRole("spinbutton", { name: /Base quote/ })).toHaveValue(200000);
});
