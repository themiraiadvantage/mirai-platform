export type CatalogueAccess = {
  active: boolean;
  amount: number;
  months: number;
  termsVersion: string;
  startsAt: string | null;
  expiresAt: string | null;
};
export type CataloguePayment = {
  id: string;
  reference: string;
  amount: number;
  status: "PENDING" | "SUCCESS" | "FAILED" | "EXPIRED";
  mode: string;
  paidAt: string | null;
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  checkoutExpiresAt: string;
  authorizationUrl: string | null;
  buyer?: { id: string; name: string; email: string };
};
export type CataloguePaymentPage = {
  items: CataloguePayment[];
  paid: number;
  total: number;
  active: number;
  nextCursor: string | null;
};
