// Motor de cobros CoDi de Recreo: cierre del día, reenvíos, conciliación y vencimientos.
// Un resumen del día por tutor (suma a los hermanos) = un cobro al día.
// Pey no tiene sandbox ni permite cancelar/devolver cobros por API: cada push de más es una
// solicitud extra en el banco del tutor (y un posible pago doble), por eso se reutilizan.
import "server-only";
import type { Charge, ChargeKind, ChargeOrigin, Prisma } from "@/generated/prisma/client";
import {
  chargeConcept,
  chargeExpirationSeconds,
  chargeNumRef,
  DEMO_MESSAGE,
  isDemoCharge,
  normalizePhone,
  PUSH_RESEND_AFTER_MS,
} from "@/lib/charge-helpers";
import { db } from "@/lib/db";
import { toCents } from "@/lib/format";
import * as peyApi from "@/lib/pey";
import { PeyError } from "@/lib/pey";
import { lockSummary, markSummaryPaid, settleSummary } from "@/lib/settle";
import { processPeyEvent } from "@/lib/webhook";

export { isDemoCharge, PUSH_RESEND_AFTER_MS } from "@/lib/charge-helpers";

/** Cliente de Pey inyectable (las pruebas pasan uno falso; nunca se monkeypatchea el módulo). */
export type PeyClient = Pick<typeof peyApi, "createPushCharge" | "createQrCharge" | "getTransaction" | "listQrTransactions">;
export type ChargeDeps = { pey?: PeyClient };

function peyOf(deps?: ChargeDeps): PeyClient {
  return deps?.pey ?? peyApi;
}

/** Error con código HTTP sugerido y mensaje listo para mostrar. */
export class ChargeError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "ChargeError";
    this.status = status;
  }
}

/** Un intento de cobro que no recibió respuesta de Pey en este tiempo se da por fallido. */
const STUCK_CHARGE_MS = 5 * 60_000;
/** La conciliación espera un poco antes de preguntarle a Pey por un push (le da chance al webhook). */
const RECONCILE_AFTER_MS = 2 * 60_000;

function peyErrorToChargeError(err: unknown): ChargeError {
  if (err instanceof ChargeError) return err;
  if (err instanceof PeyError) {
    let status = 502;
    if (err.status === 429 || err.status === 503) status = err.status;
    else if (err.type === "CONFIG") status = 500;
    else if (err.status === 400 || err.type === "INVALID_PARAMETER") status = 400;
    return new ChargeError(err.message, status);
  }
  console.error("[charges] error inesperado", err);
  return new ChargeError("No se pudo generar el cobro CoDi. Intenta de nuevo.", 500);
}

/**
 * Cobros que el tutor todavía puede pagar en la app de su banco: los que no han vencido en Pey,
 * aunque aquí ya no estén PENDING (CANCELLED porque el resumen se pagó por otro lado): Pey no
 * permite cancelarlos y siguen vivos hasta que vencen. Útil para avisar "ignora el cobro anterior".
 */
export function payableInBankWhere(now: Date = new Date()): Prisma.ChargeWhereInput {
  return {
    duplicate: false,
    OR: [
      { status: "PENDING", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      { status: "CANCELLED", expiresAt: { gt: now } },
    ],
  };
}

export type SentCharge = Charge & { reused: boolean; demo: boolean };

export type SendOptions = {
  /** Reenvío: con un push pendiente de 10 min o más, manda uno nuevo. Por omisión: sí, salvo en el cierre. */
  resend?: boolean;
  /** Limita a una tiendita o a un tutor (autorización de quien lo pide). */
  scope?: { storeId?: string; tutorId?: string };
  now?: Date;
  deps?: ChargeDeps;
};

/**
 * Manda (o reutiliza) el cobro CoDi de un resumen del día ya cerrado (CHARGED).
 * PUSH: notificación al celular del tutor (POST /codi/pn).
 * QR: respaldo que el tutor escanea en /pagar/<id> (POST /codi/qr); se crea solo cuando se pide.
 *
 * Sin duplicados: si ya hay un cobro PENDING vigente del mismo tipo, lo regresa (reused = true).
 * Excepción: un push de 10 min o más con `resend` (tiendita o tutor) manda uno nuevo.
 * Tutor de demostración (isDemo): crea el Charge marcado como demo y NUNCA llama a Pey.
 * Lanza ChargeError con mensaje legible.
 */
export async function sendSummaryCharge(
  summaryId: string,
  kind: ChargeKind,
  origin: ChargeOrigin,
  opts: SendOptions = {},
): Promise<SentCharge> {
  if (kind !== "PUSH" && kind !== "QR") throw new ChargeError("Tipo de cobro inválido (PUSH o QR).");
  const now = opts.now ?? new Date();
  const resend = opts.resend ?? origin !== "CLOSE";

  const summary = await db.dailySummary.findFirst({
    where: { id: summaryId, ...(opts.scope?.storeId ? { storeId: opts.scope.storeId } : {}), ...(opts.scope?.tutorId ? { tutorId: opts.scope.tutorId } : {}) },
    include: {
      tutor: true,
      store: true,
      orders: { where: { cancelledAt: null }, orderBy: { createdAt: "asc" }, select: { child: { select: { firstName: true } } } },
    },
  });
  if (!summary) throw new ChargeError("No encontramos ese resumen del día.", 404);
  if (summary.status === "PAID") throw new ChargeError("Este resumen del día ya está pagado.", 409);
  if (summary.status === "OPEN") throw new ChargeError("El día todavía no se cierra; el cobro sale al cerrar el día.", 409);

  const demo = summary.tutor.isDemo;
  const names = [...new Set(summary.orders.map((o) => o.child.firstName))];
  const concept = chargeConcept(names, summary.dayKey);
  const phoneNumber = normalizePhone(summary.tutor.phone);
  const badPhone = kind === "PUSH" && !demo && phoneNumber.length !== 10;
  const bankAccountId = summary.store.peyBankAccountId || process.env.PEY_DEFAULT_BANK_ACCOUNT_ID || undefined;
  const expirationS = chargeExpirationSeconds(now);
  const expiresAt = new Date(now.getTime() + expirationS * 1000);

  // 1) Bajo candado del resumen (dos clics seguidos no crean dos cobros): si hay uno vigente del
  //    mismo tipo lo regresamos; si no, registramos el intento ANTES de llamar a Pey (si el webhook
  //    llega muy rápido, el Charge ya existe y su chargeId viaja en la metadata).
  const started = await db.$transaction(async (tx): Promise<{ reused: Charge } | { created: Charge } | { paid: true }> => {
    await lockSummary(tx, summaryId);
    const fresh = await tx.dailySummary.findUniqueOrThrow({ where: { id: summaryId }, select: { status: true, total: true } });
    if (fresh.status === "PAID") return { paid: true };
    const t = now.getTime();
    const live = await tx.charge.findFirst({
      where: {
        summaryId,
        kind,
        status: "PENDING",
        duplicate: false,
        OR: [
          // Un QR se puede pagar varias veces mientras está vigente: reutilizarlo evita pagos dobles.
          { expiresAt: { gt: new Date(t + 60_000) }, ...(kind === "QR" && !demo ? { qrString: { not: null } } : {}) },
          { expiresAt: null, createdAt: { gt: new Date(t - 60_000) } }, // otro clic lo está generando ahorita
        ],
      },
      orderBy: { createdAt: "desc" },
    });
    if (live) {
      const canResend = kind === "PUSH" && resend && t - live.createdAt.getTime() >= PUSH_RESEND_AFTER_MS;
      if (!canResend) return { reused: live };
    }
    if (toCents(fresh.total) <= 0) throw new ChargeError("Este resumen del día no tiene nada que cobrar.", 409);
    const seq = await tx.charge.count({ where: { summary: { storeId: summary.storeId, dayKey: summary.dayKey } } });
    const created = await tx.charge.create({
      data: {
        summaryId,
        kind,
        origin,
        amount: fresh.total,
        concept,
        numRef: chargeNumRef(summary.dayKey, seq + 1),
        status: badPhone ? "FAILED" : "PENDING",
        createdAt: now,
        ...(demo ? { errorMessage: DEMO_MESSAGE, expiresAt } : {}),
        ...(badPhone ? { errorMessage: "El celular del tutor debe tener 10 dígitos para mandarle el cobro CoDi." } : {}),
      },
    });
    return { created };
  });
  if ("paid" in started) throw new ChargeError("Este resumen del día ya está pagado.", 409);
  if ("reused" in started) return { ...started.reused, reused: true, demo: isDemoCharge(started.reused) };
  const charge = started.created;
  if (badPhone) throw new ChargeError(charge.errorMessage ?? "Celular inválido.", 400);
  if (demo) return { ...charge, reused: false, demo: true };

  const amount = Number(charge.amount.toFixed(2));
  const metadata: peyApi.PeyMetadata = {
    app: "recreo",
    chargeId: charge.id,
    summaryId,
    dayKey: summary.dayKey,
    children: names.join(", ").slice(0, 200),
  };
  const pey = peyOf(opts.deps);

  try {
    let updated: Charge;
    if (kind === "PUSH") {
      const res = await pey.createPushCharge({
        amount,
        phoneNumber,
        concept,
        expiration: expirationS,
        numRef: charge.numRef,
        bankAccountId,
        metadata,
      });
      updated = await db.charge.update({
        where: { id: charge.id },
        data: { peyTransactionId: res.transactionId, peyCodiId: res.codiId ?? null, expiresAt },
      });
    } else {
      const res = await pey.createQrCharge({
        amount,
        concept,
        expiration: expirationS,
        numRef: charge.numRef,
        generateImage: false, // la UI arma la imagen con qrString
        bankAccountId,
        metadata,
      });
      updated = await db.charge.update({
        where: { id: charge.id },
        data: { peyQrId: res.id, qrString: res.qrString, expiresAt },
      });
    }
    return { ...updated, reused: false, demo: false };
  } catch (err) {
    const ce = peyErrorToChargeError(err);
    // Si el webhook ya lo marcó PAID mientras esperábamos, no lo tocamos.
    await db.charge
      .updateMany({ where: { id: charge.id, status: "PENDING" }, data: { status: "FAILED", errorMessage: ce.message } })
      .catch((e) => console.error("[charges] no se pudo marcar FAILED", charge.id, e));
    throw ce;
  }
}

// ---------- Cierre del día ----------

export type CloseResult = {
  summaryId: string;
  tutorId: string;
  ok: boolean;
  demo?: boolean;
  reused?: boolean;
  chargeId?: string;
  error?: string;
};

export type CloseDaySummary = {
  storeId: string;
  dayKey: string;
  /** Resúmenes que pasaron de OPEN a CHARGED en esta corrida. */
  closed: number;
  /** Push enviados a Pey (nuevos). */
  sent: number;
  /** Cobros de tutores de demostración (no salen a Pey). */
  demo: number;
  /** Ya tenían un cobro vigente (corrida repetida): no se mandó otro. */
  reused: number;
  failed: number;
  /** Resúmenes en $0 (todo se deshizo): se quedan OPEN y no se cobran. */
  skippedZero: number;
  /** Pey pidió esperar (429/503): el resto sale en la siguiente corrida. */
  stoppedEarly: boolean;
  results: CloseResult[];
};

/**
 * Cierra el día `dayKey` de una tiendita: cada resumen OPEN con total > 0 pasa a CHARGED
 * (closedAt) y se le manda UN push CoDi al tutor. El QR de respaldo se crea después, solo
 * si alguien lo pide (sendSummaryCharge(..., "QR", ...)).
 *
 * Idempotente: una segunda corrida no vuelve a cerrar ni manda otro push mientras el primero
 * siga vigente. Sí reintenta los resúmenes CHARGED cuyos cobros fallaron todos (o que se
 * quedaron sin cobro porque la corrida anterior se cortó).
 *
 * Resúmenes en $0 (p. ej. se deshicieron todos los pedidos): se dejan OPEN; no bloquean
 * (unpaidDaysWhere exige CHARGED y total > 0) y no tiene sentido cobrar $0.
 */
export async function closeDay(
  storeId: string,
  dayKey: string,
  now: Date = new Date(),
  opts: { deps?: ChargeDeps } = {},
): Promise<CloseDaySummary> {
  const out: CloseDaySummary = {
    storeId,
    dayKey,
    closed: 0,
    sent: 0,
    demo: 0,
    reused: 0,
    failed: 0,
    skippedZero: 0,
    stoppedEarly: false,
    results: [],
  };

  const candidates = await db.dailySummary.findMany({
    where: {
      storeId,
      dayKey,
      OR: [
        { status: "OPEN", total: { gt: 0 } },
        // Reintento: cerrado pero sin ningún cobro que haya salido.
        { status: "CHARGED", charges: { none: { status: { not: "FAILED" } } } },
      ],
    },
    orderBy: { createdAt: "asc" },
    select: { id: true, tutorId: true, status: true },
  });

  for (const c of candidates) {
    if (c.status === "OPEN") {
      const r = await closeSummary(c.id, c.tutorId, now);
      if (r === "zero") {
        out.skippedZero++;
        continue;
      }
      if (r === "paid") continue;
      if (r === "closed") out.closed++;
      // "already": otra corrida lo cerró; sendSummaryCharge reutiliza el cobro si ya salió.
    }

    if (out.stoppedEarly) continue; // ya cerrado; el cobro sale en la siguiente corrida
    try {
      const ch = await sendSummaryCharge(c.id, "PUSH", "CLOSE", { now, deps: opts.deps, resend: false });
      if (ch.reused) out.reused++;
      else if (ch.demo) out.demo++;
      else out.sent++;
      out.results.push({ summaryId: c.id, tutorId: c.tutorId, ok: true, demo: ch.demo, reused: ch.reused, chargeId: ch.id });
    } catch (err) {
      const ce = peyErrorToChargeError(err);
      if (ce.status === 409) continue; // se pagó o quedó en $0 mientras tanto
      out.failed++;
      out.results.push({ summaryId: c.id, tutorId: c.tutorId, ok: false, error: ce.message });
      if (ce.status === 429 || ce.status === 503) out.stoppedEarly = true;
    }
  }

  console.log(
    `[cierre] ${storeId} ${dayKey}: cerrados=${out.closed} enviados=${out.sent} demo=${out.demo} reutilizados=${out.reused} fallidos=${out.failed} en_cero=${out.skippedZero}${out.stoppedEarly ? " (Pey pidió esperar)" : ""}`,
  );
  return out;
}

/**
 * Cierra y cobra YA el resumen de un solo tutor (sin cerrar el día de toda la tiendita).
 * Lo usan el botón "Cobrar ya" de la tiendita y el modo jurado ("Mandarme el cobro ahora"):
 * el jurado recibe su push al momento y los demás niños pueden seguir pidiendo.
 */
export async function closeSummaryNow(
  summaryId: string,
  opts: { storeId?: string; tutorId?: string; origin?: ChargeOrigin; now?: Date; deps?: ChargeDeps } = {},
): Promise<SentCharge> {
  const now = opts.now ?? new Date();
  const s = await db.dailySummary.findFirst({
    where: { id: summaryId, ...(opts.storeId ? { storeId: opts.storeId } : {}), ...(opts.tutorId ? { tutorId: opts.tutorId } : {}) },
    select: { id: true, tutorId: true, status: true },
  });
  if (!s) throw new ChargeError("No encontramos ese resumen del día.", 404);
  if (s.status === "PAID") throw new ChargeError("Este resumen del día ya está pagado.", 409);
  if (s.status === "OPEN") {
    const r = await closeSummary(s.id, s.tutorId, now);
    if (r === "zero") throw new ChargeError("Todavía no hay nada que cobrar hoy.", 409);
    if (r === "paid") throw new ChargeError("Este resumen del día ya está pagado.", 409);
  }
  return sendSummaryCharge(s.id, "PUSH", opts.origin ?? "STORE", { now, deps: opts.deps, resend: false });
}

/**
 * OPEN -> CHARGED con el total recalculado desde los pedidos vigentes.
 * Bloquea primero a los niños del tutor (el mismo candado que toma registerOrder), así un
 * pedido que se está registrando en ese instante termina antes o ve el día ya cerrado.
 */
async function closeSummary(summaryId: string, tutorId: string, now: Date): Promise<"closed" | "already" | "paid" | "zero"> {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Child" WHERE "tutorId" = ${tutorId} ORDER BY id FOR UPDATE`;
    await lockSummary(tx, summaryId);
    const s = await tx.dailySummary.findUniqueOrThrow({ where: { id: summaryId }, select: { status: true } });
    if (s.status === "PAID") return "paid";
    if (s.status === "CHARGED") return "already";
    const agg = await tx.order.aggregate({ _sum: { total: true }, where: { summaryId, cancelledAt: null } });
    const total = agg._sum.total;
    if (!total || toCents(total) <= 0) {
      await tx.dailySummary.update({ where: { id: summaryId }, data: { total: 0 } });
      return "zero";
    }
    await tx.dailySummary.update({ where: { id: summaryId }, data: { status: "CHARGED", closedAt: now, total } });
    return "closed";
  });
}

// ---------- Pagos fuera de CoDi ----------

export type CashResult = { ok: true; alreadyPaid: boolean; cancelledCharges: number };

/**
 * La tiendita recibió el pago en efectivo: resumen PAID (método CASH) y sus cobros pendientes
 * -> CANCELLED. Ojo: en Pey esos cobros siguen vivos hasta que vencen; si el tutor los paga
 * también, entran como pago doble (duplicate) para devolverse por fuera.
 */
export async function markSummaryPaidCash(
  summaryId: string,
  opts: { storeId?: string; now?: Date } = {},
): Promise<CashResult> {
  const now = opts.now ?? new Date();
  return db.$transaction(async (tx) => {
    const s = await tx.dailySummary.findFirst({
      where: { id: summaryId, ...(opts.storeId ? { storeId: opts.storeId } : {}) },
      select: { id: true },
    });
    if (!s) throw new ChargeError("No encontramos ese resumen del día.", 404);
    await lockSummary(tx, summaryId);
    const fresh = await tx.dailySummary.findUniqueOrThrow({ where: { id: summaryId }, select: { status: true } });
    if (fresh.status === "PAID") return { ok: true, alreadyPaid: true, cancelledCharges: 0 } as const;
    if (fresh.status === "OPEN") {
      throw new ChargeError("El día sigue abierto. Ciérralo primero para registrar el pago en efectivo.", 409);
    }
    const pending = await tx.charge.count({ where: { summaryId, status: "PENDING" } });
    await markSummaryPaid(tx, summaryId, now, "CASH");
    return { ok: true, alreadyPaid: false, cancelledCharges: pending } as const;
  });
}

/**
 * Solo para cobros de demostración (tutor isDemo): simula que el tutor pagó por CoDi, con la
 * misma regla que un webhook real (settleSummary). Un cobro real nunca pasa por aquí.
 */
export async function payDemoCharge(
  chargeId: string,
  opts: { storeId?: string; now?: Date } = {},
): Promise<{ settled: boolean; duplicate: boolean; summaryId: string }> {
  const now = opts.now ?? new Date();
  const charge = await db.charge.findFirst({
    where: { id: chargeId, ...(opts.storeId ? { summary: { storeId: opts.storeId } } : {}) },
    select: { id: true, errorMessage: true, status: true, peyTransactionId: true, peyQrId: true },
  });
  if (!charge) throw new ChargeError("No encontramos ese cobro.", 404);
  if (!isDemoCharge(charge) || charge.peyTransactionId || charge.peyQrId) {
    throw new ChargeError("Solo los cobros de demostración se pueden simular.", 409);
  }
  if (charge.status !== "PENDING") throw new ChargeError("Ese cobro de demostración ya no está pendiente.", 409);
  const r = await db.$transaction((tx) => settleSummary(tx, chargeId, now, { demo: true }));
  return { settled: r.settled, duplicate: !r.settled, summaryId: r.summaryId };
}

// ---------- Conciliación y vencimientos ----------

export type ReconcileScope = { storeId?: string; summaryId?: string; chargeId?: string; tutorId?: string };

const lastViewCheck = new Map<string, number>();
const VIEW_CHECK_EVERY_MS = 10_000;
const VIEW_MIN_AGE_MS = 15_000;

/**
 * Respaldo inmediato del webhook mientras alguien mira la pantalla (página de pago, del tutor o
 * cierre): si hay cobros pendientes en ese alcance, le pregunta a Pey, como mucho cada 10 s por
 * pantalla. Así un pago real se ve en segundos aunque el webhook no llegue. Nunca lanza.
 */
export async function reconcileOnView(scope: ReconcileScope, now: Date = new Date()): Promise<number> {
  if (!process.env.PEY_API_KEY) return 0;
  const key = JSON.stringify(scope);
  const last = lastViewCheck.get(key) ?? 0;
  if (now.getTime() - last < VIEW_CHECK_EVERY_MS) return 0;
  lastViewCheck.set(key, now.getTime());
  if (lastViewCheck.size > 500) lastViewCheck.clear();
  try {
    return await reconcilePendingCharges(now, { scope, minAgeMs: VIEW_MIN_AGE_MS, limit: 10 });
  } catch (err) {
    console.warn("[reconcile] fallo al revisar desde la pantalla:", err instanceof Error ? err.message : err);
    return 0;
  }
}

/**
 * Respaldo del webhook: le pregunta a Pey (GET /transaction) por los cobros que todavía se
 * pueden pagar o se pudieron pagar hace poco, y aplica los pagos con la misma lógica
 * idempotente del webhook (eventId "reconcile:<transactionId>"; además se deduplica por
 * transactionId). Incluye:
 * - push/QR PENDING (push con al menos 2 min, para darle chance al webhook),
 * - CANCELLED/EXPIRED recientes (en Pey siguen vivos: un pago tardío es un pago doble),
 * - QR ya pagados pero vigentes (un QR se puede pagar dos veces).
 * Los cobros de demostración no tienen ids de Pey y nunca se consultan. Nunca lanza.
 */
export async function reconcilePendingCharges(
  now: Date = new Date(),
  opts: { scope?: ReconcileScope; deps?: ChargeDeps; limit?: number; minAgeMs?: number } = {},
): Promise<number> {
  if (!opts.deps?.pey && !process.env.PEY_API_KEY) return 0;
  const pey = peyOf(opts.deps);
  const recent = new Date(now.getTime() - 48 * 3600_000);
  const scope = opts.scope ?? {};
  const where: Prisma.ChargeWhereInput = {
    OR: [
      { status: "PENDING", kind: "QR" },
      { status: "PENDING", kind: "PUSH", createdAt: { lt: new Date(now.getTime() - (opts.minAgeMs ?? RECONCILE_AFTER_MS)) } },
      { status: { in: ["EXPIRED", "CANCELLED"] }, OR: [{ expiresAt: null }, { expiresAt: { gte: recent } }], updatedAt: { gte: recent } },
      { status: "PAID", kind: "QR", duplicate: false, peyQrId: { not: null }, expiresAt: { gt: now } },
    ],
    AND: [{ OR: [{ peyTransactionId: { not: null } }, { peyQrId: { not: null } }] }],
    ...(scope.chargeId ? { id: scope.chargeId } : {}),
    ...(scope.summaryId ? { summaryId: scope.summaryId } : {}),
    ...(scope.storeId || scope.tutorId
      ? { summary: { ...(scope.storeId ? { storeId: scope.storeId } : {}), ...(scope.tutorId ? { tutorId: scope.tutorId } : {}) } }
      : {}),
  };

  const charges = await db.charge.findMany({
    where,
    // PENDING primero (orden del enum): son los que el tutor todavía puede estar pagando.
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: opts.limit ?? 25,
    select: { id: true, kind: true, peyTransactionId: true, peyQrId: true },
  });

  let applied = 0;
  for (const c of charges) {
    try {
      type Paid = { id: string; amount?: number; datePaid?: number | null; metadata?: Record<string, unknown> | null };
      let paid: Paid[] = [];
      let type: "codi.pn.payment_received" | "codi.qr.payment_received" = "codi.pn.payment_received";
      if (c.kind === "QR" && c.peyQrId) {
        type = "codi.qr.payment_received";
        // Cada pago al QR es una transacción: todas cuentan (un QR pagado dos veces = pago doble).
        paid = (await pey.listQrTransactions(c.peyQrId)).filter((t) => t.status === "PAID");
      } else if (c.peyTransactionId) {
        const t = await pey.getTransaction(c.peyTransactionId);
        if (t.status === "PAID") paid = [t];
      }
      for (const p of paid) {
        const r = await processPeyEvent(`reconcile:${p.id}`, {
          type,
          transactionId: p.id,
          ...(type === "codi.qr.payment_received" ? { codiQrId: c.peyQrId } : {}),
          amount: p.amount,
          datePaid: p.datePaid ?? undefined,
          metadata: { ...(p.metadata ?? {}), chargeId: c.id },
        });
        if (r.status === "paid" || r.status === "duplicate_payment") applied++;
      }
    } catch (err) {
      console.warn(`[reconcile] no se pudo consultar Pey para Charge ${c.id}:`, err instanceof Error ? err.message : err);
    }
  }
  return applied;
}

/**
 * Cobros que vencieron sin pagarse: PENDING con expiresAt pasado -> EXPIRED (antes confirma con
 * Pey que no se hayan pagado). El resumen sigue CHARGED sin pagar: el niño no puede pedir hasta
 * que se pague, y el tutor o la tiendita pueden pedir otro cobro.
 * Un cobro sin vencimiento ni ids de Pey es un intento que nunca terminó (el proceso se cortó
 * antes de la respuesta de Pey): pasados unos minutos -> FAILED para que no bloquee reenvíos.
 */
export async function expireStaleCharges(
  now: Date = new Date(),
  opts: { storeId?: string; reconcile?: boolean; deps?: ChargeDeps } = {},
): Promise<{ reconciled: number; expired: number; failedStuck: number }> {
  const reconciled =
    opts.reconcile === false ? 0 : await reconcilePendingCharges(now, { scope: { storeId: opts.storeId }, deps: opts.deps });
  const summaryScope: Prisma.DailySummaryWhereInput = opts.storeId ? { storeId: opts.storeId } : {};

  const expired = await db.charge.updateMany({
    where: { status: "PENDING", expiresAt: { lt: now }, summary: summaryScope },
    data: { status: "EXPIRED" },
  });
  const stuck = await db.charge.updateMany({
    where: {
      status: "PENDING",
      expiresAt: null,
      peyTransactionId: null,
      peyQrId: null,
      createdAt: { lt: new Date(now.getTime() - STUCK_CHARGE_MS) },
      summary: summaryScope,
    },
    data: { status: "FAILED", errorMessage: "Pey no respondió a tiempo; vuelve a mandar el cobro." },
  });
  return { reconciled, expired: expired.count, failedStuck: stuck.count };
}
