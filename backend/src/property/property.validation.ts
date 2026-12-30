import { BadRequestException } from "@nestjs/common";
import { z } from "zod";
import { isDroneVideoUrl } from "./drone-footage";

const text = (max: number) => z.string().trim().max(max);
const money = z.number().int().min(0).max(1_000_000_000_000);
const siteChecks = z
  .array(
    z
      .object({
        key: text(50).min(1),
        label: text(100).min(1),
        result: z.enum(["ok", "further", "nodata"]),
        source: text(1000),
        date: text(40),
        reviewer: text(160),
        notes: text(2000),
      })
      .strict(),
  )
  .max(30)
  .refine(
    (checks) => new Set(checks.map((check) => check.key)).size === checks.length,
    "Each site check must have a unique ID.",
  );
export const siteAssessmentInput = z
  .object({
    version: z.number().int().min(1),
    siteStatus: text(200).min(1),
    checks: siteChecks,
  })
  .strict();
const passVerdict = z.enum(["Good", "Watch", "Moderate", "Information"]);
const passSuitability = z
  .array(
    z
      .object({
        use: text(120),
        verdict: z.enum(["Good", "Watch"]),
        why: text(1000),
      })
      .strict(),
  )
  .max(12);
const passFindings = z
  .array(
    z
      .object({
        id: text(60).min(1),
        title: text(160),
        verdict: passVerdict,
        finding: text(2000),
        meaning: text(2000),
        next: text(2000),
      })
      .strict(),
  )
  .max(40)
  .refine(
    (findings) => new Set(findings.map((finding) => finding.id)).size === findings.length,
    "Each finding must have a unique ID.",
  );
export const miraiPassInput = z
  .object({
    version: z.number().int().min(1).optional(),
    reportNo: text(60),
    reportDate: text(60),
    surveyor: text(160),
    size: text(200),
    coordinate: text(300),
    summary: text(4000),
    suitability: passSuitability.default([]),
    findings: passFindings.default([]),
    beforePayment: z.array(text(1000)).max(20).default([]),
    disclaimer: text(4000).default(""),
    published: z.boolean(),
  })
  .strict();
export const plotInput = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^[A-Z0-9-]{3,30}$/, {
        message:
          "Use 3 to 30 uppercase letters, numbers or hyphens for the plot code, for example EPE-001.",
      }),
    title: text(160),
    description: text(10000),
    location: text(160),
    lga: text(100),
    state: text(100),
    size: z.number().int().min(0).max(10000000),
    price: money,
    legalFee: money,
    surveyFee: money,
    documentationFee: money,
    reservationFee: money,
    accessMonths: z.number().int().min(1).max(120),
    publication: z.enum(["Draft", "Published", "Archived"]),
    availability: z.enum(["Available", "In progress", "Sold"]),
    verification: z.enum(["unchecked", "pending", "in_progress", "verified"]),
    coEnabled: z.boolean(),
    coMonths: z.number().int().min(1).max(120),
    coDepositPercent: z.number().int().min(0).max(100),
    version: z.number().int().min(1).optional(),
    details: z
      .object({
        droneFootage: z
          .array(
            z
              .object({
                title: text(120).min(1),
                url: text(2000).refine(
                  isDroneVideoUrl,
                  "Use an HTTPS YouTube, Vimeo, MP4 or WebM video link.",
                ),
              })
              .strict(),
          )
          .max(6)
          .default([]),
        plans: z
          .array(z.enum(["Outright", "3mo", "6mo"]))
          .min(1)
          .max(3),
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        siteStatus: text(200),
        docSummary: text(1000),
        notes: text(5000),
        beacons: z
          .array(
            z
              .object({
                id: text(30).min(1),
                lat: z.number().min(-90).max(90),
                lng: z.number().min(-180).max(180),
              })
              .strict(),
          )
          .max(100)
          .default([]),
        checks: siteChecks.default([]),
      })
      .strict(),
  })
  .strict();
export const policyInput = z
  .object({ title: text(160).min(3), body: text(20000).min(30) })
  .strict();
export const requestInput = z
  .object({
    plotId: z.string().uuid(),
    policyId: z.string().uuid(),
    version: z.number().int().min(1),
    accepted: z.literal(true),
    preference: text(500),
  })
  .strict();
export const matchInput = z
  .object({
    firstRequestId: z.string().uuid(),
    secondRequestId: z.string().uuid(),
    agreement: text(20000).min(30),
    notes: text(5000),
  })
  .strict();
export const contributionInput = z
  .object({
    requestId: z.string().uuid(),
    amount: z.number().positive().max(1e12).multipleOf(0.01),
    reference: text(120).min(3),
    receivedAt: z.string().datetime({ offset: true }),
  })
  .strict();
export const allocationInput = z
  .object({
    portions: z
      .array(
        z
          .object({
            userId: z.string().uuid(),
            portion: text(2000).min(5),
            documentId: z.string().uuid(),
          })
          .strict(),
      )
      .length(2),
  })
  .strict();
export const assetInput = z
  .object({
    name: text(160).min(1),
    mime: z.enum(["image/png", "image/jpeg", "image/webp", "application/pdf"]),
    kind: z.enum(["PHOTO", "LISTING_DOCUMENT", "BROCHURE", "PRIVATE_DOCUMENT"]),
    base64: z
      .string()
      .max(7_000_000)
      .regex(/^[A-Za-z0-9+/]+={0,2}$/),
  })
  .strict();
export const matchAcceptanceInput = z.object({ matchId: z.string().uuid() }).strict();
export const pageInput = z
  .object({
    cursor: z.string().uuid().optional(),
    q: text(128).optional(),
    status: text(30).optional(),
  })
  .strict();
export const siteChecksPageInput = pageInput.extend({ status: text(200).optional() });
export const miraiPassPageInput = pageInput.extend({
  status: z.enum(["Published", "Draft", "Not started"]).optional(),
});
export function parse<T extends z.ZodTypeAny>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new BadRequestException(
      result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
    );
  return result.data;
}
