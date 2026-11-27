"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authenticatedRequest } from "@/lib/announcement-api";
import { post } from "@/lib/property-api";
import type { Reservation, ReservationPage } from "@/lib/reservation-api";
import { Modal } from "./admin-ui";

export function AdminStartPurchase({ created }: { created: (row: Reservation) => void }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [plotCode, setPlotCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function start() {
    setBusy(true);
    setError("");
    try {
      const result = await post<{ id: string; code: string }>("/admin/purchases", {
        email,
        plotCode: plotCode.trim().toUpperCase(),
      });
      const records = await authenticatedRequest<ReservationPage>(
        "/admin/reservations?q=" + encodeURIComponent(result.code),
      );
      const row = records.items.find((item) => item.id === result.id);
      if (!row) throw new Error("Purchase started. Refresh reservations to open its schedule.");
      setOpen(false);
      created(row);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the purchase.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        Start purchase
      </Button>
      {open && (
        <Modal
          open
          title="Start a plot purchase"
          description="Create a purchase record after agreeing the plot with the buyer."
          onClose={() => {
            if (!busy) setOpen(false);
          }}
        >
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              void start();
            }}
          >
            <p className="text-sm leading-6 text-muted-foreground">
              The buyer needs an active annual pass. Starting a purchase reserves this specific
              plot. You can issue the agreed payment schedule next.
            </p>
            <label className="grid gap-2 text-sm font-medium">
              Buyer email
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="grid gap-2 text-sm font-medium">
              Plot code
              <Input
                required
                value={plotCode}
                onChange={(e) => setPlotCode(e.target.value)}
                placeholder="EPE-001"
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
            <Button disabled={busy} type="submit">
              {busy ? "Starting…" : "Start purchase"}
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
