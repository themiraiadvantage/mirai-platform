import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AdminSettings } from "./AdminManagement";
const mocks = vi.hoisted(() => ({ role: "SUPER_ADMIN", request: vi.fn() }));
vi.mock("./admin-auth", () => ({
  adminRequest: mocks.request,
  useAdminAccess: () => ({ user: { staffRole: mocks.role } }),
}));
const settings = {
  company: "MIRAI Database",
  email: "support@example.com",
  phone: "",
  reservationFee: 42000,
  accessMonths: 18,
};
function open() {
  render(<AdminSettings />);
}
beforeEach(() => {
  localStorage.clear();
  mocks.role = "SUPER_ADMIN";
  mocks.request.mockReset();
  mocks.request.mockResolvedValue(settings);
});
afterEach(cleanup);
describe("live admin settings", () => {
  it("shows the annual price and saves company settings without per-plot defaults", async () => {
    open();
    const fee = await screen.findByLabelText("Annual catalogue access (₦)");
    expect(fee).toHaveValue(30000);
    expect(fee).toHaveAttribute("readonly");
    expect(screen.queryByText("Explore safely")).not.toBeInTheDocument();
    expect(screen.queryByText("Preview data")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Company name"), {
      target: { value: "Updated company" },
    });
    mocks.request.mockResolvedValue({ ...settings, company: "Updated company" });
    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
    await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(2));
    const options = mocks.request.mock.calls.at(-1)?.[1];
    expect(JSON.parse(options.body)).toEqual({
      company: "Updated company",
      email: settings.email,
      phone: "",
    });
  });
  it("lets admins save the profile while keeping protected defaults read-only and out of the request", async () => {
    mocks.role = "ADMIN";
    open();
    const fee = await screen.findByLabelText("Annual catalogue access (₦)");
    expect(fee).toHaveAttribute("readonly");
    expect(screen.getByLabelText("Access duration (months)")).toHaveAttribute("readonly");
    fireEvent.change(screen.getByLabelText("Company name"), { target: { value: "New company" } });
    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
    await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(2));
    expect(JSON.parse(mocks.request.mock.calls[1][1].body)).toEqual({
      company: "New company",
      email: settings.email,
      phone: "",
    });
  });
  it("shows a save failure and preserves the edit for retry", async () => {
    open();
    const company = await screen.findByLabelText("Company name");
    fireEvent.change(company, { target: { value: "My company" } });
    mocks.request.mockRejectedValue(new Error("Saving failed"));
    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Saving failed");
    expect(company).toHaveValue("My company");
  });
  it("blocks stale browser defaults on load failure and supports retry", async () => {
    mocks.request.mockRejectedValueOnce(new Error("Cannot load settings"));
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot load settings");
    expect(screen.queryByLabelText("Company name")).not.toBeInTheDocument();
    mocks.request.mockResolvedValue(settings);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Company name")).toHaveValue(settings.company);
  });
});
