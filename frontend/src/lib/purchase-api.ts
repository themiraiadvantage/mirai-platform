export type BuyerPayment = {
  id: string;
  buyer?: { id: string; name: string; email: string };
  purpose: "Instalment" | "Co-ownership contribution";
  plot: { code: string; title: string };
  reference: string;
  amount: number;
  status: "PENDING" | "FAILED" | "SUCCESS" | "REVIEW_REQUIRED";
  paidAt: string | null;
  authorizationUrl: string | null;
  createdAt: string;
};

export type Purchase = {
  id: string;
  reservationId: string;
  plan: "Outright" | "3mo" | "6mo";
  plot: BuyerPayment["plot"] & { location: string; state: string };
  stage: "Payment" | "Documentation" | "Complete";
  allocatedAt: string | null;
  document: { id: string; name: string } | null;
  total: number;
  paid: number;
  instalments: {
    id: string;
    number: number;
    amount: number;
    dueAt: string;
    payment: Pick<
      BuyerPayment,
      "reference" | "amount" | "status" | "paidAt" | "authorizationUrl"
    > | null;
  }[];
};

export type PurchasePage = {
  items: Purchase[];
  total: number;
  completed: number;
  paid: number;
  next: { amount: number; dueAt: string; code: string } | null;
  nextCursor: string | null;
};

export const purchasePlans = { Outright: "Outright", "3mo": "3 months", "6mo": "6 months" };
export const instalmentDate = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", { timeZone: "Africa/Lagos", dateStyle: "medium" });
