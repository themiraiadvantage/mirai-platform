import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import AdminShell from "./AdminShell";

const mocks = vi.hoisted(() => ({
  path: "/admin",
  request: vi.fn(),
  replace: vi.fn(),
  session: { id: "admin-1", name: "Admin", email: "admin@example.com", role: "buyer" } as
    { id: string; name: string; email: string; role: string } | null | undefined,
}));
const router = { replace: mocks.replace };
vi.mock("next/navigation", () => ({ usePathname: () => mocks.path, useRouter: () => router }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiRequest: mocks.request,
}));
vi.mock("@/lib/session", () => ({
  useSession: () => mocks.session,
  getAccessToken: async () => "token",
  signOut: vi.fn(),
}));
const access = {
  user: {
    id: "admin-1",
    name: "Admin",
    email: "admin@example.com",
    staffRole: "ADMIN",
    staffActive: true,
  },
  permissions: ["dashboard", "documents", "settings"],
};
function Page() {
  return <p>Content for {mocks.path}</p>;
}
function Harness() {
  return (
    <AdminShell>
      <Page />
    </AdminShell>
  );
}
beforeEach(() => {
  localStorage.clear();
  mocks.path = "/admin";
  mocks.replace.mockReset();
  mocks.session = { id: "admin-1", name: "Admin", email: "admin@example.com", role: "buyer" };
  mocks.request.mockReset();
  mocks.request.mockResolvedValue(access);
});
afterEach(cleanup);
describe("persistent admin navigation", () => {
  it("keeps the real admin navigation mounted when the page changes", async () => {
    const view = render(
      <AdminShell>
        <Page />
      </AdminShell>,
    );
    await screen.findByText("Content for /admin");
    expect(screen.queryByText("Operations preview")).not.toBeInTheDocument();
    expect(mocks.request.mock.calls.map(([path]) => path)).toEqual(["/admin/auth/me"]);
    const navigation = screen.getByRole("navigation", { name: "Admin navigation" });
    mocks.path = "/admin/documents";
    view.rerender(
      <AdminShell>
        <Page />
      </AdminShell>,
    );
    expect(screen.getByText("Content for /admin/documents")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Admin navigation" })).toBe(navigation);
    expect(mocks.request).toHaveBeenCalledTimes(1);
  });
  it("checks permissions for every route without removing the sidebar or rendering forbidden content", async () => {
    const view = render(<Harness />);
    await screen.findByText("Content for /admin");
    const sidebar = screen.getByRole("navigation", { name: "Admin navigation" });
    mocks.path = "/admin/staff";
    view.rerender(<Harness />);
    expect(screen.getByRole("alert")).toHaveTextContent("does not have access");
    expect(screen.queryByText("Content for /admin/staff")).not.toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Admin navigation" })).toBe(sidebar);
    mocks.path = "/admin/documents";
    view.rerender(<Harness />);
    expect(screen.getByText("Content for /admin/documents")).toBeInTheDocument();
    expect(mocks.request).toHaveBeenCalledTimes(1);
  });
  it("rechecks on focus and removes protected content after admin access is revoked", async () => {
    render(<Harness />);
    await screen.findByText("Content for /admin");
    mocks.request.mockRejectedValueOnce(new ApiError("Admin access suspended", 403));
    fireEvent(window, new Event("focus"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Admin access suspended");
    expect(screen.queryByText("Content for /admin")).not.toBeInTheDocument();
  });
  it("keeps the sidebar during a token/session refresh for the same account", async () => {
    const view = render(<Harness />);
    await screen.findByText("Content for /admin");
    const sidebar = screen.getByRole("navigation", { name: "Admin navigation" });
    mocks.request.mockImplementation(() => new Promise(() => {}));
    mocks.session = { ...mocks.session! };
    view.rerender(<Harness />);
    expect(screen.getByRole("navigation", { name: "Admin navigation" })).toBe(sidebar);
    expect(screen.getByText("Content for /admin")).toBeInTheDocument();
    await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(2));
  });
  it("shows only the workspace frame before a session is verified", () => {
    mocks.session = undefined;
    render(<Harness />);
    expect(screen.getByLabelText("Admin navigation loading")).toBeInTheDocument();
    expect(screen.queryByText("Content for /admin")).not.toBeInTheDocument();
    expect(mocks.request).not.toHaveBeenCalled();
  });
});
