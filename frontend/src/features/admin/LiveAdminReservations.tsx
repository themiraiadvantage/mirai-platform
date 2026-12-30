"use client";
import { PageHead } from "./admin-ui";
import { BuyerPaymentRecords } from "@/features/dashboard/BuyerPaymentRecords";
import { CataloguePaymentRecords } from "@/features/dashboard/CataloguePaymentRecords";

export function LiveAdminReservations() {
  return <>
    <PageHead title="Payments" description="Review manual payment submissions and historical access payments." />
    <BuyerPaymentRecords admin />
    <CataloguePaymentRecords admin />
  </>;
}
