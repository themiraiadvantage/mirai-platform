const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
require("dotenv/config");

test(
  "annual access migration credits paid time and preserves existing reservations and purchases",
  {
    skip: process.env.RUN_DATABASE_TESTS !== "1",
  },
  async () => {
    const { Client } = require("pg");
    const db = new Client({ connectionString: process.env.DATABASE_URL });
    const schema = "mirai_access_migration_" + randomUUID().replaceAll("-", "");
    const migration = "20261122000200_annual_catalogue_access";
    await db.connect();
    try {
      await db.query(`CREATE SCHEMA "${schema}"`);
      await db.query(`SET search_path TO "${schema}"`);
      const earlier = fs
        .readdirSync("prisma/migrations", { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && entry.name < migration)
        .map((entry) => entry.name)
        .sort()
        .map((name) => fs.readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8"))
        .join("\n")
        .replace(/^BEGIN;\r?$/gm, "")
        .replace(/^COMMIT;\r?$/gm, "")
        .replaceAll('"public"', `"${schema}"`);
      await db.query(earlier);
      const userId = randomUUID();
      await db.query(
        'INSERT INTO "User" (id,email,name,"passwordHash","emailVerifiedAt","updatedAt") VALUES ($1,$2,$3,$4,NOW(),NOW())',
        [userId, "paid-buyer@example.invalid", "Paid buyer", "not-a-login-password"],
      );
      const reservations = [];
      const plots = [];
      for (let i = 0; i < 2; i++) {
        const plotId = randomUUID(),
          reservationId = randomUUID();
        plots.push(plotId);
        reservations.push(reservationId);
        await db.query(
          `INSERT INTO "PropertyPlot" (
        id,code,title,description,location,lga,state,size,price,"legalFee","surveyFee",
        "documentationFee","reservationFee","accessMonths",publication,availability,details,"updatedAt"
      ) VALUES ($1,$2,'Land','Description','Epe','Epe','Lagos',600,6000000,0,0,0,30000,12,'Published','Reserved','{}',NOW())`,
          [plotId, "MIGRATE-" + i],
        );
        await db.query(
          `INSERT INTO "PlotReservation" (
        id,"userId","plotId",status,"amountKobo","accessMonths","termsVersion","acceptedAt",
        snapshot,"checkoutExpiresAt","accessExpiresAt","updatedAt"
      ) VALUES ($1,$2,$3,'ACTIVE',3000000,12,'reservation-test-v1',NOW(),'{}',NOW(),NOW() + INTERVAL '1 year',NOW())`,
          [reservationId, userId, plotId],
        );
        await db.query(
          `INSERT INTO "ReservationPayment" (
        id,"reservationId",reference,"amountKobo",status,"paidAt","updatedAt"
      ) VALUES ($1,$2,$3,3000000,'SUCCESS',NOW(),NOW())`,
          [randomUUID(), reservationId, "MIRAI-" + randomUUID().replaceAll("-", "")],
        );
      }
      await db.query('INSERT INTO "PlotPurchase" (id,"reservationId",plan) VALUES ($1,$2,$3)', [
        randomUUID(),
        reservations[1],
        "Outright",
      ]);
      const sql = fs
        .readFileSync(`prisma/migrations/${migration}/migration.sql`, "utf8")
        .replaceAll('"public"', `"${schema}"`);
      await db.query(sql);
      const passes = (await db.query('SELECT * FROM "CataloguePayment"')).rows;
      assert.equal(passes.length, 1);
      assert.equal(passes[0].userId, userId);
      assert.equal(passes[0].status, "SUCCESS");
      assert.ok(passes[0].expiresAt > new Date());
      assert.equal(
        (await db.query('SELECT availability FROM "PropertyPlot" WHERE id=$1', [plots[0]])).rows[0]
          .availability,
      "Reserved",
      );
      assert.equal(
        (await db.query('SELECT availability FROM "PropertyPlot" WHERE id=$1', [plots[1]])).rows[0]
          .availability,
        "Reserved",
      );
      assert.equal(
        (await db.query('SELECT status FROM "PlotReservation" WHERE id=$1', [reservations[0]]))
          .rows[0].status,
      "ACTIVE",
      );
      assert.equal(
        (await db.query('SELECT status FROM "PlotReservation" WHERE id=$1', [reservations[1]]))
          .rows[0].status,
        "ACTIVE",
      );
      assert.equal(
        (await db.query('SELECT COUNT(*)::int AS count FROM "ReservationPayment"')).rows[0].count,
        2,
      );
    } finally {
      await db.query("SET search_path TO public");
      await db.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await db.end();
    }
  },
);
