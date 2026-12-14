// Marcar un resumen del día como pagado, con la misma regla en todos lados
// (webhook, conciliación con GET /transaction, pago en efectivo, pago de demostración).
import "server-only";
import type { PaymentMethod, Prisma } from "@/generated/prisma/client";

type Tx = Prisma.TransactionClient;

/** Candado de la fila del resumen: webhook, conciliación y efectivo se serializan aquí. */
export async function lockSummary(tx: Tx, summaryId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "DailySummary" WHERE id = ${summaryId} FOR UPDATE`;
}

/**
 * Marca el resumen PAID solo si todavía no lo estaba (UPDATE condicional: si dos pagos llegan
 * a la vez, Postgres serializa la fila y el segundo ve count = 0). Si lo marcó, cancela en
 * nuestra base los demás cobros pendientes del resumen (en Pey siguen vivos hasta que vencen:
 * no hay endpoint para cancelar; si alguien los paga, entra como pago doble).
 */
export async function markSummaryPaid(
  tx: Tx,
  summaryId: string,
  paidAt: Date,
  method: PaymentMethod,
  exceptChargeId?: string,
): Promise<boolean> {
  const r = await tx.dailySummary.updateMany({
    where: { id: summaryId, status: { not: "PAID" } },
    data: { status: "PAID", paidAt, method },
  });
  if (r.count === 0) return false;
  await tx.charge.updateMany({
    where: { summaryId, status: "PENDING", ...(exceptChargeId ? { id: { not: exceptChargeId } } : {}) },
    data: { status: "CANCELLED" },
  });
  return true;
}

export type SettleResult = { settled: true; summaryId: string } | { settled: false; duplicate: true; summaryId: string };

/**
 * Aplica el pago CoDi de un cobro. Idempotente:
 * - si el cobro ya está PAID, no hace nada (settled: false, duplicate: cobro.duplicate);
 * - si el resumen ya estaba PAID (otro cobro, efectivo), el cobro queda PAID con
 *   duplicate = true: es un pago de más que la tiendita devuelve por fuera (refundedAt);
 * - si no, el resumen queda PAID (método CODI) y los demás cobros pendientes -> CANCELLED.
 * Debe correr dentro de una transacción; bloquea la fila del resumen.
 */
export async function settleSummary(
  tx: Tx,
  chargeId: string,
  paidAt: Date,
  raw: Prisma.InputJsonValue | null,
  opts: { transactionId?: string } = {},
): Promise<SettleResult> {
  const pre = await tx.charge.findUniqueOrThrow({ where: { id: chargeId }, select: { summaryId: true } });
  await lockSummary(tx, pre.summaryId);
  const charge = await tx.charge.findUniqueOrThrow({ where: { id: chargeId } });
  if (charge.status === "PAID") {
    return charge.duplicate
      ? { settled: false, duplicate: true, summaryId: charge.summaryId }
      : { settled: true, summaryId: charge.summaryId };
  }

  const settled = await markSummaryPaid(tx, charge.summaryId, paidAt, "CODI", charge.id);
  await tx.charge.update({
    where: { id: charge.id },
    data: {
      status: "PAID",
      paidAt,
      duplicate: !settled,
      ...(raw !== null ? { rawWebhook: raw } : {}),
      // En QR el transactionId llega con el pago.
      ...(!charge.peyTransactionId && opts.transactionId ? { peyTransactionId: opts.transactionId } : {}),
    },
  });
  if (!settled) {
    console.warn(`[settle] pago doble: el resumen ${charge.summaryId} ya estaba pagado (Charge ${charge.id})`);
    return { settled: false, duplicate: true, summaryId: charge.summaryId };
  }
  return { settled: true, summaryId: charge.summaryId };
}
