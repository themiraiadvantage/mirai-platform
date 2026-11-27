const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
require("dotenv/config");

test(
  "Annual catalogue access and purchase lifecycle in isolated PostgreSQL",
  { skip: process.env.RUN_DATABASE_TESTS !== "1" },
  async (t) => {
    const { Client } = require("pg");
    const admin = new Client({ connectionString: process.env.DATABASE_URL });
    const schema = "mirai_payments_" + randomUUID().replaceAll("-", "");
    let app;
    await admin.connect();
    try {
      await admin.query(`CREATE SCHEMA "${schema}"`);
      const sql = fs
        .readdirSync("prisma/migrations", { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => e.name)
        .sort()
        .map((name) => fs.readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8"))
        .join("\n")
        .replace(/^BEGIN;\r?$/gm, "")
        .replace(/^COMMIT;\r?$/gm, "")
        .replaceAll('"public"', `"${schema}"`);
      await admin.query("BEGIN");
      await admin.query(`SET LOCAL search_path TO "${schema}"`);
      await admin.query(sql);
      await admin.query("COMMIT");
      const url = new URL(process.env.DATABASE_URL);
      url.searchParams.set("schema", schema);
      process.env.DATABASE_URL = url.toString();
      process.env.NODE_ENV = "test";
      process.env.PAYSTACK_SECRET_KEY = "sk_test_integration";
      process.env.PAYSTACK_PUBLIC_KEY = "pk_test_integration";
      const gateway = new Map();
      const { Test } = require("@nestjs/testing");
      const { ThrottlerStorage } = require("@nestjs/throttler");
      const { AppModule } = require("../dist/app.module");
      const { PaystackService } = require("../dist/payments/paystack.service");
      const { PaystackService: RealGateway } = require("../dist/payments/paystack.service");
      const { CloudinaryService } = require("../dist/property/cloudinary.service");
      const { PrismaService } = require("../dist/database/prisma.service");
      const { JwtService } = require("@nestjs/jwt");
      const { config } = require("../dist/config");
      const { setupApp } = require("../dist/setup");
      app = (
        await Test.createTestingModule({ imports: [AppModule] })
          .overrideProvider(PaystackService)
          .useValue({
            assertConfigured() {},
            initialize: async (email, amount, reference) => {
              gateway.set(reference, {
                reference,
                amount,
                customer: { email },
                currency: "NGN",
                domain: "test",
                status: "pending",
                id: reference,
                paid_at: null,
              });
              return "https://checkout.paystack.com/test-" + reference;
            },
            verify: async (reference) => {
              if (!gateway.has(reference)) throw new Error("Unknown reference");
              return structuredClone(gateway.get(reference));
            },
            authenticateWebhook: (raw, signature) =>
              new RealGateway().authenticateWebhook(raw, signature),
          })
          .overrideProvider(CloudinaryService)
          .useValue({
            uploadPhoto: async () => ({
              publicId: `mirai/plots/${randomUUID()}`,
              url: "https://res.cloudinary.com/test/image/authenticated/test.png",
              format: "png",
              version: 1,
            }),
            deliveryUrl: () =>
              "https://res.cloudinary.com/test/image/authenticated/s--signed--/test.png",
          })
          .compile()
      ).createNestApplication({ rawBody: true });
      setupApp(app);
      await app.init();
      t.beforeEach(() => app.get(ThrottlerStorage).onApplicationShutdown());
      const db = app.get(PrismaService),
        api = require("supertest")(app.getHttpServer());
      async function account(name, role = null, permissions = []) {
        const user = await db.user.create({
          data: {
            name,
            email: `${name}@example.invalid`,
            passwordHash: "not-a-login-password",
            emailVerifiedAt: new Date(),
            staffRole: role,
            staffActive: !!role,
            staffPermissions: permissions,
          },
        });
        const session = await db.session.create({
          data: {
            userId: user.id,
            familyId: randomUUID(),
            refreshTokenHash: randomUUID(),
            expiresAt: new Date(Date.now() + 3600000),
          },
        });
        const token = await app.get(JwtService).signAsync(
          { sub: user.id, sid: session.id },
          {
            secret: config.JWT_SECRET,
            algorithm: "HS256",
            issuer: config.API_URL,
            audience: "mirai-web",
            expiresIn: "1h",
          },
        );
        return { ...user, token };
      }
      const owner = await account("owner", "SUPER_ADMIN"),
        staff = await account("staff", "ADMIN"),
        limited = await account("limited", "ADMIN", ["dashboard"]);
      const a = await account("buyer-a"),
        b = await account("buyer-b"),
        c = await account("buyer-c");
      const get = (path, user = owner) =>
        api.get("/api/v1" + path).auth(user.token, { type: "bearer" });
      const post = (path, body, user = owner) =>
        api
          .post("/api/v1" + path)
          .auth(user.token, { type: "bearer" })
          .send(body);
      const makePlot = (code) =>
        db.propertyPlot.create({
          data: {
            code,
            title: "600 sqm plot in Epe",
            description: "Test plot",
            location: "Epe",
            lga: "Epe",
            state: "Lagos",
            size: 600,
            price: 6000000,
            legalFee: 100000,
            surveyFee: 200000,
            documentationFee: 100000,
            reservationFee: 30000,
            accessMonths: 12,
            publication: "Published",
            availability: "Available",
            details: { plans: ["Outright", "3mo", "6mo"] },
          },
        });
      const terms = { accepted: true, termsVersion: "annual-catalogue-v1" };
      const annual = "/catalogue-access";
      let reference;
      function paid(ref, extra = {}) {
        Object.assign(gateway.get(ref), {
          status: "success",
          paid_at: new Date().toISOString(),
          ...extra,
        });
      }
      async function startAccess(buyer) {
        const result = (await post(annual + "/checkout", terms, buyer).expect(201)).body;
        return result.authorizationUrl.split("test-").at(-1);
      }

      await t.test(
        "catalogue and documents require paid access and per-plot checkout is retired",
        async () => {
          const p = await makePlot("ACCESS-PLOT");
          const file = await db.plotAsset.create({
            data: {
              plotId: p.id,
              name: "brochure.pdf",
              kind: "BROCHURE",
              mime: "application/pdf",
              data: Buffer.from("%PDF-1.4\nAnnual brochure"),
            },
          });
          await api.get("/api/v1/plots").expect(401);
          const teaser = (await api.get("/api/v1/plots/featured").expect(200)).body.items[0];
          assert.equal(teaser.details, undefined);
          assert.equal(teaser.assets.length, 0);
          await get("/plots", a).expect(403);
          await get("/plots/ACCESS-PLOT", a).expect(403);
          await get("/co-ownership/offers", a).expect(403);
          await get("/saved-plots", a).expect(403);
          await api.get("/api/v1/plots/assets/" + file.id).expect(404);
          await get("/plots/documents/" + file.id, a).expect(403);
          await post("/reservations/checkout", {}, a).expect(400);
          const status = (await get(annual, a).expect(200)).body;
          assert.equal(status.active, false);
          assert.equal(status.amount, 30000);
          assert.equal(status.months, 12);
        },
      );
      await t.test(
        "annual checkout is fixed-price, requires consent and reuses one pending checkout",
        async () => {
          await post(annual + "/checkout", { ...terms, amount: 1 }, a).expect(400);
          await post(annual + "/checkout", { ...terms, accepted: false }, a).expect(400);
          await post(annual + "/checkout", terms, owner).expect(403);
          const [first, retry] = await Promise.all([
            post(annual + "/checkout", terms, a).expect(201),
            post(annual + "/checkout", terms, a).expect(201),
          ]);
          assert.equal(first.body.authorizationUrl, retry.body.authorizationUrl);
          reference = first.body.authorizationUrl.split("test-").at(-1);
          assert.equal(gateway.get(reference).amount, 3000000);
          assert.equal(await db.plotReservation.count(), 0);
          assert.equal(await db.propertyPlot.count({ where: { availability: "Reserved" } }), 0);
          await post(annual + "/verify", { reference }, b).expect(404);
          const pending = (await post(annual + "/verify", { reference }, a).expect(201)).body;
          assert.equal(pending.status, "PENDING");
          assert.equal((await get(annual, a)).body.active, false);
        },
      );
      await t.test(
        "verification rejects changed amount, email, currency and gateway mode",
        async () => {
          const correct = structuredClone(gateway.get(reference));
          for (const extra of [
            { amount: 1 },
            { customer: { email: b.email } },
            { currency: "USD" },
            { domain: "live" },
            { reference: "MIRAI-ACCESS-" + "0".repeat(32) },
          ]) {
            gateway.set(reference, {
              ...correct,
              status: "success",
              paid_at: new Date().toISOString(),
              ...extra,
            });
            await post(annual + "/verify", { reference }, a).expect(400);
          }
          gateway.set(reference, correct);
          assert.equal((await get(annual, a)).body.active, false);
        },
      );
      await t.test(
        "one payment unlocks every plot for one year without reserving land",
        async () => {
          await makePlot("ACCESS-SECOND");
          paid(reference);
          const confirmed = (await post(annual + "/verify", { reference }, a).expect(201)).body;
          assert.equal(confirmed.status, "SUCCESS");
          const start = new Date(confirmed.startsAt),
            end = new Date(confirmed.expiresAt);
          assert.equal(end.getUTCFullYear(), start.getUTCFullYear() + 1);
          assert.equal(end.getUTCMonth(), start.getUTCMonth());
          assert.equal((await get(annual, a)).body.active, true);
          assert.equal((await get(annual, b)).body.active, false);
          const plots = (await get("/plots", a).expect(200)).body;
          assert.equal(plots.items.length, 2);
          await get("/plots/ACCESS-PLOT", a).expect(200);
          await get("/plots/ACCESS-SECOND", a).expect(200);
          const brochure = await db.plotAsset.findFirst({ where: { kind: "BROCHURE" } });
          await get("/plots/documents/" + brochure.id, a).expect(200);
          await post(annual + "/verify", { reference }, a).expect(201);
          assert.equal(
            await db.buyerNotification.count({
              where: { userId: a.id, title: "Your annual plot access is active" },
            }),
            1,
          );
          assert.equal(await db.plotReservation.count(), 0);
          assert.equal(await db.propertyPlot.count({ where: { availability: "Reserved" } }), 0);
          assert.equal(
            (await post(annual + "/checkout", terms, a).expect(201)).body.authorizationUrl,
            null,
          );
          assert.equal((await get(annual + "/payments", b)).body.total, 0);
          assert.equal((await get(annual + "/payments", a)).body.paid, 30000);
          await get("/admin/catalogue-access/payments", limited).expect(403);
          assert.equal(
            (await get("/admin/catalogue-access/payments", owner)).body.items[0].buyer.id,
            a.id,
          );
          const reservationsStaff = await account("reservations-reader", "ADMIN", ["reservations"]);
          const accessList = (
            await get("/admin/catalogue-access/payments", reservationsStaff).expect(200)
          ).body;
          assert.equal(accessList.active, 1);
          assert.equal(accessList.paid, 30000);
          await post("/admin/catalogue-access/verify", { reference }, reservationsStaff).expect(
            403,
          );
        },
      );
      await t.test(
        "expired access is denied and the buyer can renew at the same annual price",
        async () => {
          await db.cataloguePayment.update({
            where: { reference },
            data: { expiresAt: new Date(Date.now() - 1000) },
          });
          await get("/plots", a).expect(403);
          await get("/plots/ACCESS-PLOT", a).expect(403);
          const next = await startAccess(a);
          assert.notEqual(next, reference);
          paid(next);
          await post(annual + "/verify", { reference: next }, a).expect(201);
          await get("/plots/ACCESS-PLOT", a).expect(200);
          assert.equal((await get(annual + "/payments", a)).body.paid, 60000);
        },
      );
      await t.test(
        "signed webhook verifies access once and an expired checkout can recover a late payment",
        async () => {
          const ref = await startAccess(b);
          await db.cataloguePayment.update({
            where: { reference: ref },
            data: { checkoutExpiresAt: new Date(0), status: "EXPIRED" },
          });
          paid(ref);
          const body = JSON.stringify({
            event: "charge.success",
            data: { reference: ref, amount: 1 },
          });
          const signature = require("node:crypto")
            .createHmac("sha512", "sk_test_integration")
            .update(body)
            .digest("hex");
          await api
            .post("/api/v1/payments/paystack/webhook")
            .set("Content-Type", "application/json")
            .set("x-paystack-signature", "0".repeat(128))
            .send(body)
            .expect(401);
          for (let i = 0; i < 2; i++)
            await api
              .post("/api/v1/payments/paystack/webhook")
              .set("Content-Type", "application/json")
              .set("x-paystack-signature", signature)
              .send(body)
              .expect(200);
          assert.equal((await get(annual, b)).body.active, true);
          assert.equal(
            await db.buyerNotification.count({
              where: { userId: b.id, title: "Your annual plot access is active" },
            }),
            1,
          );
          assert.equal(await db.plotReservation.count(), 0);
        },
      );
      await t.test(
        "staff explicitly start a purchase and issue instalments independently of annual access",
        async () => {
          const p = await db.propertyPlot.findUnique({ where: { code: "ACCESS-PLOT" } });
          await post("/admin/purchases", { email: a.email, plotCode: p.code }, limited).expect(403);
          await post("/admin/purchases", { email: c.email, plotCode: p.code }).expect(400);
          const started = (
            await post("/admin/purchases", { email: a.email, plotCode: p.code }).expect(201)
          ).body;
          await post("/admin/purchases", { email: b.email, plotCode: p.code }).expect(409);
          const schedule = (
            await post("/admin/reservations/" + started.id + "/purchase", {
              plan: "Outright",
              firstDue: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
            }).expect(201)
          ).body;
          assert.equal(schedule.total, 6400000);
          assert.equal(schedule.instalments.length, 1);
          assert.equal(await db.reservationPayment.count(), 0);
          assert.equal(
            (await db.propertyPlot.findUnique({ where: { id: p.id } })).availability,
            "Reserved",
          );
          await get("/purchases/ACCESS-PLOT", a).expect(200);
          await get("/purchases/ACCESS-PLOT", b).expect(404);
          const checkout = (
            await post(
              "/buyer-payments/checkout",
              { instalmentId: schedule.instalments[0].id },
              a,
            ).expect(201)
          ).body;
          const ref = checkout.authorizationUrl.split("test-").at(-1);
          paid(ref);
          assert.equal(
            (await post("/buyer-payments/verify", { reference: ref }, a).expect(201)).body.status,
            "SUCCESS",
          );
          assert.equal((await get("/purchases/ACCESS-PLOT", a)).body.stage, "Documentation");
        },
      );
    } finally {
      if (app) await app.close();
      await admin.query("ROLLBACK");
      await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await admin.end();
    }
  },
);
