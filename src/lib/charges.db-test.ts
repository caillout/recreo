// Prueba de integración del motor de cobros contra la base local (DATABASE_URL de .env).
// Pey va FALSO (inyectado): nunca se manda un cobro real. Además se borra PEY_API_KEY del
// proceso, así que si algo se saltara la inyección, el cliente real fallaría sin llamar a Pey.
// Usa su propia tiendita ("test-charges-store") y la borra al terminar; no toca "demo-store".
// Correr: npm run test:db
import "dotenv/config";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { Webhook } from "standardwebhooks";
import { db } from "@/lib/db";
import { PeyError, type CreatePushChargeInput, type CreateQrChargeInput, type PeyTransaction } from "@/lib/pey";
import {
  closeDay,
  expireStaleCharges,
  isDemoCharge,
  markSummaryPaidCash,
  payDemoCharge,
  reconcilePendingCharges,
  sendSummaryCharge,
  type PeyClient,
} from "@/lib/charges";
import { runDailyClose } from "@/lib/cierre";
import { processPeyEvent, verifyPeyWebhook } from "@/lib/webhook";

delete process.env.PEY_API_KEY;
process.env.PEY_API_BASE_URL = "http://127.0.0.1:9"; // por si acaso: nada sale a internet

const STORE = "test-charges-store";
const RUN = randomBytes(4).toString("hex");
const REAL_PHONE = "5512345678"; // inventado; Pey es falso
const BAD_PEY_PHONE = "5599999999"; // el Pey falso lo rechaza
const DEMO_PHONE = "5500000999";

// ---------- Pey falso ----------
let seq = 0;
const calls = { push: [] as CreatePushChargeInput[], qr: [] as CreateQrChargeInput[], get: [] as string[] };
const paidTx = new Set<string>();
const qrPayments = new Map<string, PeyTransaction[]>();
const fakePey: PeyClient = {
  async createPushCharge(input) {
    calls.push.push(input);
    if (input.phoneNumber === BAD_PEY_PHONE) throw new PeyError("Pey rechazó los datos del cobro (teléfono sin CoDi).", 400, "INVALID_PARAMETER");
    return { transactionId: `tx_${RUN}_${++seq}`, codiId: `codi_${seq}` };
  },
  async createQrCharge(input) {
    calls.qr.push(input);
    return { id: `qr_${RUN}_${++seq}`, qrString: `CODI-QR-${seq}`, qrImage: null };
  },
  async getTransaction(id) {
    calls.get.push(id);
    return { id, status: paidTx.has(id) ? "PAID" : "PENDING", datePaid: null };
  },
  async listQrTransactions(qrId) {
    return qrPayments.get(qrId) ?? [];
  },
};
const deps = { pey: fakePey };

// ---------- Datos ----------
const ids = { real: "", demo: "", zero: "", bad: "", sofia: "", diego: "", ana: "", beto: "", carla: "" };

async function cleanup() {
  await db.store.deleteMany({ where: { id: STORE } });
  await db.webhookEvent.deleteMany({
    where: { OR: [{ peyEventId: { startsWith: `test-${RUN}` } }, { peyEventId: { contains: `_${RUN}_` } }] },
  });
}

async function dayWithOrders(tutorId: string, dayKey: string, orders: { childId: string; total: number; cancelled?: boolean }[]) {
  const live = orders.filter((o) => !o.cancelled).reduce((s, o) => s + o.total, 0);
  const s = await db.dailySummary.create({ data: { storeId: STORE, tutorId, dayKey, total: live } });
  for (const o of orders) {
    await db.order.create({
      data: {
        childId: o.childId,
        summaryId: s.id,
        total: o.total,
        cancelledAt: o.cancelled ? new Date() : null,
        items: { create: [{ name: "Torta", emoji: "🥪", category: "COMIDA", unitPrice: o.total }] },
      },
    });
  }
  return s.id;
}

before(async () => {
  await cleanup();
  await db.store.create({ data: { id: STORE, name: "Tiendita de prueba" } });
  const mk = (name: string, phone: string, isDemo: boolean) =>
    db.tutor.create({ data: { storeId: STORE, name, phone, accessToken: `tok-${RUN}-${phone}`, isDemo, consentAt: new Date() } });
  const real = await mk("Mamá de Sofía y Diego", REAL_PHONE, false);
  const demo = await mk("Papá de Ana", DEMO_PHONE, true);
  const zero = await mk("Mamá de Beto", "5511111111", false);
  const bad = await mk("Tía de Carla", BAD_PEY_PHONE, false);
  Object.assign(ids, { real: real.id, demo: demo.id, zero: zero.id, bad: bad.id });
  const kid = (tutorId: string, firstName: string) =>
    db.child.create({ data: { storeId: STORE, tutorId, firstName, grade: 3, dailyLimit: 50 } });
  ids.sofia = (await kid(real.id, "Sofía")).id;
  ids.diego = (await kid(real.id, "Diego")).id;
  ids.ana = (await kid(demo.id, "Ana")).id;
  ids.beto = (await kid(zero.id, "Beto")).id;
  ids.carla = (await kid(bad.id, "Carla")).id;
});

after(async () => {
  await cleanup();
  await db.$disconnect();
});

const DAY = "2026-12-10";
const CLOSE_AT = new Date("2026-12-10T21:30:00Z"); // 15:30 CDMX
const plus = (ms: number) => new Date(CLOSE_AT.getTime() + ms);
const MIN = 60_000;

let realSummary = "";
let demoSummary = "";
let zeroSummary = "";

test("closeDay: un push por tutor real, demo sin Pey, $0 se queda abierto", async () => {
  realSummary = await dayWithOrders(ids.real, DAY, [
    { childId: ids.sofia, total: 35 },
    { childId: ids.diego, total: 15 },
    { childId: ids.diego, total: 10, cancelled: true }, // deshecho: no cuenta
  ]);
  demoSummary = await dayWithOrders(ids.demo, DAY, [{ childId: ids.ana, total: 20 }]);
  // Total guardado > 0 pero todos los pedidos deshechos (total desfasado): se recalcula a 0.
  zeroSummary = await dayWithOrders(ids.zero, DAY, [{ childId: ids.beto, total: 12, cancelled: true }]);
  await db.dailySummary.update({ where: { id: zeroSummary }, data: { total: 12 } });

  const r = await closeDay(STORE, DAY, CLOSE_AT, { deps });
  assert.equal(r.closed, 2);
  assert.equal(r.sent, 1);
  assert.equal(r.demo, 1);
  assert.equal(r.skippedZero, 1);
  assert.equal(r.failed, 0);

  assert.equal(calls.push.length, 1);
  const p = calls.push[0];
  assert.equal(p.phoneNumber, REAL_PHONE);
  assert.equal(p.amount, 50);
  assert.equal(p.concept, "Recreo 10 dic: Sofía y Diego");
  assert.equal(p.expiration, 20.5 * 3600);
  assert.match(p.numRef ?? "", /^[0-9]{1,7}$/);

  const s = await db.dailySummary.findUniqueOrThrow({ where: { id: realSummary }, include: { charges: true } });
  assert.equal(s.status, "CHARGED");
  assert.equal(s.closedAt?.toISOString(), CLOSE_AT.toISOString());
  assert.equal(s.charges.length, 1);
  assert.equal(p.metadata?.chargeId, s.charges[0].id);
  assert.equal(p.metadata?.summaryId, realSummary);
  assert.equal(s.charges[0].status, "PENDING");
  assert.equal(s.charges[0].peyTransactionId, `tx_${RUN}_1`);
  assert.equal(s.charges[0].expiresAt?.toISOString(), "2026-12-11T18:00:00.000Z");

  const z = await db.dailySummary.findUniqueOrThrow({ where: { id: zeroSummary } });
  assert.equal(z.status, "OPEN");
  assert.equal(Number(z.total), 0);
});

test("tutor de demostración: Charge marcado demo, sin ids de Pey y nunca llama a Pey", async () => {
  const d = await db.dailySummary.findUniqueOrThrow({ where: { id: demoSummary }, include: { charges: true } });
  assert.equal(d.status, "CHARGED");
  assert.equal(d.charges.length, 1);
  const c = d.charges[0];
  assert.equal(isDemoCharge(c), true);
  assert.equal(c.status, "PENDING");
  assert.equal(c.peyTransactionId, null);
  assert.ok(c.expiresAt);

  const qr = await sendSummaryCharge(demoSummary, "QR", "TUTOR", { now: plus(MIN), deps });
  assert.equal(qr.demo, true);
  assert.equal(qr.qrString, null);
  const push = await sendSummaryCharge(demoSummary, "PUSH", "STORE", { now: plus(20 * MIN), deps });
  assert.equal(push.demo, true);
  assert.equal(calls.qr.length, 0);
  assert.ok(calls.push.every((x) => x.phoneNumber !== DEMO_PHONE));
});

test("closeDay es idempotente: segunda corrida no cierra ni manda nada", async () => {
  const r = await closeDay(STORE, DAY, plus(5 * MIN), { deps });
  assert.equal(r.closed, 0);
  assert.equal(r.sent, 0);
  assert.equal(r.demo, 0);
  assert.equal(calls.push.length, 1);
  assert.equal(await db.charge.count({ where: { summaryId: realSummary } }), 1);
});

test("reenvío: reutiliza el push si tiene < 10 min, manda otro después; el QR se reutiliza", async () => {
  const a = await sendSummaryCharge(realSummary, "PUSH", "STORE", { now: plus(5 * MIN), deps });
  assert.equal(a.reused, true);
  assert.equal(calls.push.length, 1);

  const b = await sendSummaryCharge(realSummary, "PUSH", "TUTOR", { now: plus(11 * MIN), deps });
  assert.equal(b.reused, false);
  assert.equal(calls.push.length, 2);

  const q1 = await sendSummaryCharge(realSummary, "QR", "TUTOR", { now: plus(12 * MIN), deps });
  const q2 = await sendSummaryCharge(realSummary, "QR", "STORE", { now: plus(13 * MIN), deps });
  assert.equal(q1.reused, false);
  assert.equal(q2.reused, true);
  assert.equal(q2.id, q1.id);
  assert.equal(calls.qr.length, 1);
  assert.ok(q1.qrString);
});

test("webhook: paga el resumen, cancela los demás cobros y es idempotente", async () => {
  const second = await db.charge.findFirstOrThrow({ where: { summaryId: realSummary, kind: "PUSH" }, orderBy: { createdAt: "desc" } });
  const ev = {
    type: "codi.pn.payment_received",
    transactionId: second.peyTransactionId,
    amount: 50,
    datePaid: Math.floor(plus(30 * MIN).getTime() / 1000),
    codiQrId: null,
    metadata: { externalMetadata: { chargeId: second.id } },
  };
  const r1 = await processPeyEvent(`test-${RUN}-1`, ev);
  assert.equal(r1.status, "paid");
  const r2 = await processPeyEvent(`test-${RUN}-1`, ev);
  assert.equal(r2.status, "duplicate");
  const r3 = await processPeyEvent(`test-${RUN}-1b`, ev); // mismo pago, otro eventId (p. ej. conciliación)
  assert.equal(r3.status, "already_paid");

  const s = await db.dailySummary.findUniqueOrThrow({ where: { id: realSummary }, include: { charges: true } });
  assert.equal(s.status, "PAID");
  assert.equal(s.method, "CODI");
  for (const c of s.charges) {
    if (c.id === second.id) assert.equal(c.status, "PAID");
    else assert.equal(c.status, "CANCELLED");
  }
  assert.equal(s.charges.filter((c) => c.duplicate).length, 0);
});

test("pago doble: el QR cancelado se paga después -> duplicate = true, sigue PAID por CoDi", async () => {
  const qr = await db.charge.findFirstOrThrow({ where: { summaryId: realSummary, kind: "QR" } });
  const r = await processPeyEvent(`test-${RUN}-2`, {
    type: "codi.qr.payment_received",
    transactionId: `qrpay_${RUN}_1`,
    codiQrId: qr.peyQrId,
    amount: 50,
    metadata: null, // sin metadata: se encuentra por codiQrId
  });
  assert.equal(r.status, "duplicate_payment");
  const after = await db.charge.findUniqueOrThrow({ where: { id: qr.id } });
  assert.equal(after.status, "PAID");
  assert.equal(after.duplicate, true);
  assert.equal(after.peyTransactionId, `qrpay_${RUN}_1`);

  // El mismo QR pagado otra vez (otro transactionId): una fila nueva, también pago doble.
  const r2 = await processPeyEvent(`test-${RUN}-3`, {
    type: "codi.qr.payment_received",
    transactionId: `qrpay_${RUN}_2`,
    codiQrId: qr.peyQrId,
    amount: 50,
  });
  assert.equal(r2.status, "duplicate_payment");
  assert.equal(await db.charge.count({ where: { summaryId: realSummary, duplicate: true } }), 2);
  const s = await db.dailySummary.findUniqueOrThrow({ where: { id: realSummary } });
  assert.equal(s.method, "CODI");
});

test("efectivo: cancela los cobros pendientes; un pago CoDi tardío queda como pago doble", async () => {
  const day = "2026-12-11";
  const sid = await dayWithOrders(ids.real, day, [{ childId: ids.sofia, total: 25 }]);
  const at = new Date("2026-12-11T21:30:00Z");
  const r = await closeDay(STORE, day, at, { deps });
  assert.equal(r.sent, 1);
  const ch = await db.charge.findFirstOrThrow({ where: { summaryId: sid } });

  const cash = await markSummaryPaidCash(sid, { storeId: STORE, now: new Date(at.getTime() + 60 * MIN) });
  assert.deepEqual(cash, { ok: true, alreadyPaid: false, cancelledCharges: 1 });
  const again = await markSummaryPaidCash(sid, { storeId: STORE });
  assert.equal(again.alreadyPaid, true);

  const s = await db.dailySummary.findUniqueOrThrow({ where: { id: sid }, include: { charges: true } });
  assert.equal(s.status, "PAID");
  assert.equal(s.method, "CASH");
  assert.equal(s.charges[0].status, "CANCELLED");

  const late = await processPeyEvent(`test-${RUN}-4`, {
    type: "codi.pn.payment_received",
    transactionId: ch.peyTransactionId,
    amount: 25,
    metadata: { chargeId: ch.id },
  });
  assert.equal(late.status, "duplicate_payment");
  const c2 = await db.charge.findUniqueOrThrow({ where: { id: ch.id } });
  assert.equal(c2.duplicate, true);
  assert.equal((await db.dailySummary.findUniqueOrThrow({ where: { id: sid } })).method, "CASH");

  // Día abierto: no se puede marcar en efectivo.
  const openId = await dayWithOrders(ids.real, "2026-12-14", [{ childId: ids.sofia, total: 5 }]);
  await assert.rejects(markSummaryPaidCash(openId), /sigue abierto/);
  await db.dailySummary.delete({ where: { id: openId } });
});

test("conciliación: GET /transaction marca pagado si el webhook no llegó; lo no pagado vence", async () => {
  const day = "2026-12-12";
  const at = new Date("2026-12-12T21:30:00Z");
  const sid = await dayWithOrders(ids.real, day, [{ childId: ids.diego, total: 18 }]);
  await closeDay(STORE, day, at, { deps });
  const ch = await db.charge.findFirstOrThrow({ where: { summaryId: sid } });

  // Con menos de 2 min no se consulta (le da chance al webhook).
  calls.get.length = 0;
  assert.equal(await reconcilePendingCharges(new Date(at.getTime() + MIN), { deps, scope: { storeId: STORE } }), 0);
  assert.ok(!calls.get.includes(ch.peyTransactionId!));

  paidTx.add(ch.peyTransactionId!);
  const n = await reconcilePendingCharges(new Date(at.getTime() + 3 * MIN), { deps, scope: { storeId: STORE } });
  assert.ok(n >= 1);
  const s = await db.dailySummary.findUniqueOrThrow({ where: { id: sid } });
  assert.equal(s.status, "PAID");
  assert.equal(s.method, "CODI");
  // Otra vez: no se vuelve a aplicar.
  assert.equal(await reconcilePendingCharges(new Date(at.getTime() + 4 * MIN), { deps, scope: { storeId: STORE } }), 0);

  // Otro día sin pagar: al pasar la vigencia, queda EXPIRED y el resumen sigue CHARGED.
  const day2 = "2026-12-13";
  const at2 = new Date("2026-12-13T21:30:00Z");
  const sid2 = await dayWithOrders(ids.real, day2, [{ childId: ids.diego, total: 9 }]);
  await closeDay(STORE, day2, at2, { deps });
  const ex = await expireStaleCharges(new Date("2026-12-14T18:30:00Z"), { storeId: STORE, deps });
  assert.ok(ex.expired >= 1);
  const s2 = await db.dailySummary.findUniqueOrThrow({ where: { id: sid2 }, include: { charges: true } });
  assert.equal(s2.status, "CHARGED");
  assert.equal(s2.charges[0].status, "EXPIRED");
});

test("Pey rechaza el push: Charge FAILED con mensaje; la siguiente corrida lo reintenta", async () => {
  const day = "2026-12-09";
  const at = new Date("2026-12-09T21:30:00Z");
  const sid = await dayWithOrders(ids.bad, day, [{ childId: ids.carla, total: 30 }]);
  const r = await closeDay(STORE, day, at, { deps });
  assert.equal(r.closed, 1);
  assert.equal(r.failed, 1);
  assert.match(r.results[0].error ?? "", /Pey rechazó/);
  const c = await db.charge.findFirstOrThrow({ where: { summaryId: sid } });
  assert.equal(c.status, "FAILED");
  assert.match(c.errorMessage ?? "", /Pey rechazó/);
  assert.equal((await db.dailySummary.findUniqueOrThrow({ where: { id: sid } })).status, "CHARGED");

  const r2 = await closeDay(STORE, day, new Date(at.getTime() + 60 * MIN), { deps });
  assert.equal(r2.closed, 0);
  assert.equal(r2.failed, 1); // lo intentó otra vez
});

test("payDemoCharge solo simula cobros de demostración (y los vencidos ya no)", async () => {
  // Para este punto, el cobro demo del 10 dic ya venció (expireStaleCharges de la prueba anterior).
  const expiredDemo = await db.charge.findFirstOrThrow({ where: { summaryId: demoSummary }, orderBy: { createdAt: "asc" } });
  assert.equal(expiredDemo.status, "EXPIRED");
  await assert.rejects(payDemoCharge(expiredDemo.id), /ya no está pendiente/);

  // La tiendita lo reenvía (otro cobro demo, tampoco sale a Pey) y el "tutor" lo paga.
  const pushesBefore = calls.push.length;
  const again = await sendSummaryCharge(demoSummary, "PUSH", "STORE", { deps });
  assert.equal(again.demo, true);
  assert.equal(calls.push.length, pushesBefore);
  const r = await payDemoCharge(again.id, { storeId: STORE });
  assert.equal(r.settled, true);
  assert.equal((await db.dailySummary.findUniqueOrThrow({ where: { id: demoSummary } })).status, "PAID");

  const real = await db.charge.findFirstOrThrow({ where: { summary: { tutorId: ids.real }, peyTransactionId: { not: null } } });
  await assert.rejects(payDemoCharge(real.id), /demostración/);
});

test("runDailyClose con closeToday=false no cierra hoy", async () => {
  const today = "2026-12-20";
  const now = new Date("2026-12-20T13:00:00Z"); // 7:00 CDMX
  const sid = await dayWithOrders(ids.real, today, [{ childId: ids.sofia, total: 7 }]);
  const r = await runDailyClose({ storeId: STORE, now, closeToday: false, deps });
  assert.equal(r.days.some((d) => d.dayKey === today), false);
  assert.equal((await db.dailySummary.findUniqueOrThrow({ where: { id: sid } })).status, "OPEN");
  const r2 = await runDailyClose({ storeId: STORE, now: new Date("2026-12-20T21:30:00Z"), deps });
  assert.ok(r2.days.some((d) => d.dayKey === today && d.closed === 1));
});

test("verifyPeyWebhook: firma Standard Webhooks válida pasa, alterada no", () => {
  const secret = "whsec_" + randomBytes(24).toString("base64");
  process.env.PEY_WEBHOOK_SECRET = secret;
  const body = JSON.stringify({ type: "codi.pn.payment_received", transactionId: "x" });
  const id = `msg_${RUN}`;
  const ts = new Date();
  const sig = new Webhook(secret).sign(id, ts, body);
  const h = new Headers({ "webhook-id": id, "webhook-timestamp": String(Math.floor(ts.getTime() / 1000)), "webhook-signature": sig });
  const ok = verifyPeyWebhook(body, h);
  assert.equal(ok.ok, true);
  const bad = verifyPeyWebhook(body.replace('"x"', '"y"'), h);
  assert.deepEqual(bad, { ok: false, status: 401, error: "Firma inválida" });
  delete process.env.PEY_WEBHOOK_SECRET;
});
