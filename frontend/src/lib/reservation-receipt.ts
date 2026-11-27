import type { ContentStack, TDocumentDefinitions } from "pdfmake/interfaces";
import { COMPANY } from "./company";
import { reservationDate, type Reservation } from "./reservation-api";
import type { BuyerPayment } from "./purchase-api";
import type { CataloguePayment } from "./catalogue-access";

const navy = "#00101A";
const muted = "#42566A";
const gold = "#AA6B24";
const line = "#D9E1E8";
const money = (amount: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
  }).format(amount);
const date = (value: string | null) =>
  value ? `${reservationDate(value)} WAT` : "Date unavailable";

function field(label: string, value: string): ContentStack {
  return {
    stack: [
      { text: label.toUpperCase(), style: "label" },
      { text: value, margin: [0, 5, 0, 0], bold: true },
    ],
  };
}

export function reservationReceipt(
  row: Reservation,
  buyerName: string | undefined,
  logo?: string,
): TDocumentDefinitions {
  const payment = row.payment;
  if (payment?.status !== "SUCCESS")
    throw new Error("A receipt is available once payment is confirmed.");
  return paymentReceipt(payment, row.plot, "Reservation", buyerName, logo, row);
}

function paymentReceipt(
  payment: Pick<BuyerPayment, "amount" | "reference" | "paidAt">,
  plot: BuyerPayment["plot"],
  purpose: string,
  buyerName?: string,
  logo?: string,
  reservation?: Reservation,
): TDocumentDefinitions {
  return {
    pageSize: "A4",
    pageMargins: [48, 48, 48, 58],
    info: { title: `MIRAI ${purpose} Receipt ${plot.code}`, author: COMPANY.name },
    defaultStyle: { fontSize: 11, color: navy, lineHeight: 1.15 },
    styles: {
      label: { fontSize: 9, bold: true, color: muted, characterSpacing: 0.65 },
      section: { fontSize: 11, bold: true, color: gold, characterSpacing: 0.75 },
    },
    content: [
      {
        columns: [
          logo
            ? { stack: [{ image: logo, fit: [104, 63] }], width: "*" }
            : { text: COMPANY.name, fontSize: 24, bold: true, width: "*" },
          {
            stack: [
              { text: "PAYMENT RECORD", style: "section" },
              { text: `${purpose} receipt`, fontSize: 25, bold: true, margin: [0, 5, 0, 0] },
            ],
            alignment: "right",
            width: "auto",
          },
        ],
      },
      {
        canvas: [
          { type: "line", x1: 0, y1: 0, x2: 499, y2: 0, lineWidth: 2, lineColor: "#DF9F53" },
        ],
        margin: [0, 18, 0, 24],
      },
      {
        table: {
          widths: ["*", "auto"],
          body: [
            [
              {
                stack: [
                  {
                    text: "TOTAL PAID",
                    fontSize: 9,
                    bold: true,
                    color: "#F3C990",
                    characterSpacing: 0.8,
                  },
                  {
                    text: money(payment.amount),
                    fontSize: 32,
                    bold: true,
                    color: "#FFFFFF",
                    margin: [0, 4, 0, 0],
                  },
                ],
              },
              {
                text: "PAYMENT CONFIRMED",
                fontSize: 9,
                bold: true,
                color: "#D0F5E5",
                alignment: "right",
                margin: [0, 4, 0, 0],
              },
            ],
          ],
        },
        layout: {
          hLineWidth: () => 0,
          vLineWidth: () => 0,
          paddingLeft: () => 20,
          paddingRight: () => 20,
          paddingTop: () => 17,
          paddingBottom: () => 17,
          fillColor: () => navy,
        },
      },
      { text: "PAYMENT DETAILS", style: "section", margin: [0, 27, 0, 12] },
      {
        columns: [
          field("Paid by", buyerName || "MIRAI account holder"),
          field("Payment received", date(payment.paidAt)),
        ],
        columnGap: 24,
      },
      { ...field("Payment reference", payment.reference), margin: [0, 16, 0, 0] },
      { text: "PLOT DETAILS", style: "section", margin: [0, 27, 0, 12] },
      {
        table: {
          widths: ["*"],
          body: [
            [
              {
                stack: [
                  { text: plot.code, style: "label" },
                  { text: plot.title, bold: true, fontSize: 15, margin: [0, 5, 0, 4] },
                  ...(reservation
                    ? [
                        {
                          text: `${reservation.plot.location}, ${reservation.plot.state} · ${reservation.plot.size} sqm`,
                          color: muted,
                        },
                      ]
                    : []),
                  ...(reservation?.accessExpiresAt
                    ? [
                        {
                          ...field(
                            reservation.status === "EXPIRED"
                              ? "Access ended"
                              : "Access valid until",
                            date(reservation.accessExpiresAt),
                          ),
                          margin: [0, 13, 0, 0],
                        } as ContentStack,
                      ]
                    : []),
                ],
              },
            ],
          ],
        },
        layout: {
          hLineWidth: () => 1,
          vLineWidth: () => 1,
          hLineColor: () => line,
          vLineColor: () => line,
          fillColor: () => "#F6F8FA",
          paddingLeft: () => 15,
          paddingRight: () => 15,
          paddingTop: () => 13,
          paddingBottom: () => 13,
        },
      },
      {
        text: reservation
          ? "This receipt confirms payment of the reservation fee. The fee is separate from the land price. This receipt is not proof of land ownership."
          : "This receipt records a confirmed payment for the plot above. Keep it with your purchase documents.",
        fontSize: 10,
        color: muted,
        margin: [0, 19, 0, 0],
      },
    ],
    footer: (page, pages) => ({
      margin: [48, 0, 48, 0],
      stack: [
        { canvas: [{ type: "line", x1: 0, y1: 0, x2: 499, y2: 0, lineWidth: 1, lineColor: line }] },
        {
          columns: [
            {
              text: [
                { text: "MIRAI  ", bold: true },
                { text: COMPANY.supportEmail, link: `mailto:${COMPANY.supportEmail}` },
              ],
            },
            { text: `${page} / ${pages}`, alignment: "right" },
          ],
          fontSize: 9,
          color: muted,
          margin: [0, 9, 0, 0],
        },
      ],
    }),
  };
}

async function loadLogo() {
  const response = await fetch("/brand/mirai-logo-no-tagline.png");
  if (!response.ok) return undefined;
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function downloadReceipt(create: (logo?: string) => TDocumentDefinitions, file: string) {
  const [{ default: pdfMake }, { default: fonts }, logo] = await Promise.all([
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
    loadLogo().catch(() => undefined),
  ]);
  pdfMake.addVirtualFileSystem(fonts);
  await pdfMake.createPdf(create(logo)).download(file);
}

export function downloadReservationReceipt(row: Reservation, buyerName?: string) {
  return downloadReceipt(
    (logo) => reservationReceipt(row, buyerName, logo),
    `MIRAI-Receipt-${row.plot.code}-${row.id.slice(0, 8)}.pdf`,
  );
}

export function downloadBuyerPaymentReceipt(payment: BuyerPayment, buyerName?: string) {
  if (payment.status !== "SUCCESS") throw new Error("Payment is not confirmed.");
  return downloadReceipt(
    (logo) => paymentReceipt(payment, payment.plot, payment.purpose, buyerName, logo),
    `MIRAI-Receipt-${payment.plot.code}-${payment.reference.slice(-8)}.pdf`,
  );
}

export function downloadCatalogueReceipt(payment: CataloguePayment, buyerName?: string) {
  if (payment.status !== "SUCCESS") throw new Error("Payment is not confirmed.");
  return downloadReceipt(
    (logo) => {
      const receipt = paymentReceipt(
        payment,
        { code: "ANNUAL ACCESS", title: "All published plots" },
        "Annual access",
        buyerName,
        logo,
      );
      if (Array.isArray(receipt.content) && payment.startsAt && payment.expiresAt)
        receipt.content.push({
          text: `Access period: ${reservationDate(payment.startsAt)} to ${reservationDate(payment.expiresAt)}. Land purchases are separate.`,
          margin: [0, 12, 0, 0],
          fontSize: 10,
          color: muted,
        });
      return receipt;
    },
    `MIRAI-Annual-Access-${payment.id.slice(0, 8)}.pdf`,
  );
}
