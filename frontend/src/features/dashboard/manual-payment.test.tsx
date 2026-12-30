import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BuyerCheckoutButton } from "./BuyerPaymentRecords";
const mocks = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("@/lib/property-api", async (original) => ({
  ...(await original<typeof import("@/lib/property-api")>()), post: (...args: unknown[]) => mocks.post(...args),
}));
afterEach(() => { cleanup(); mocks.post.mockReset(); });
it("submits a manual reference for the selected installment", async () => {
  mocks.post.mockRejectedValue(new Error("Please try again"));
  render(<BuyerCheckoutButton target={{ fencingInstalmentId: "installment-id" }} />);
  fireEvent.click(screen.getByRole("button", { name: "Record payment" }));
  fireEvent.change(screen.getByLabelText("Transfer reference"), { target: { value: "TRANSFER-123" } });
  fireEvent.click(screen.getByRole("button", { name: "Submit reference" }));
  await waitFor(() => expect(mocks.post).toHaveBeenCalledWith("/manual-payments", {
    target: { fencingInstalmentId: "installment-id" }, reference: "TRANSFER-123",
  }));
});
