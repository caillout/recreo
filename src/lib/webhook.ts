// Procesamiento de webhooks de Pey. Solo servidor.
// Formato (https://docs.pey.mx/en/docs/webhooks/): el cuerpo es un objeto plano con `type`
// en la raíz, firmado con Standard Webhooks (headers webhook-id, webhook-timestamp,
// webhook-signature; secreto whsec_... en PEY_WEBHOOK_SECRET).
import "server-only";
import { Webhook, WebhookVerificationError } from "standardwebhooks";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { peyPaidAt } from "@/lib/charge-helpers";
import { lockSummary, settleSummary } from "@/lib/settle";

export type VerifyResult =
  | { ok: true; payload: unknown; verified: boolean }
  | { ok: false; status: number; error: string };

/** Verifica la firma Standard Webhooks y parsea el JSON. */
export function verifyPeyWebhook(rawBody: string, headers: Headers): VerifyResult {
  const secret = process.env.PEY_WEBHOOK_SECRET;
  const h = {
    "webhook-id": headers.get("webhook-id") ?? "",
    "webhook-timestamp": headers.get("webhook-timestamp") ?? "",
    "webhook-signature": headers.get("webhook-signature") ?? "",
  };

  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      console.error("[webhook] PEY_WEBHOOK_SECRET no configurado; se rechaza el evento");
      return { ok: false, status: 500, error: "Webhook no configurado" };
    }
    console.warn("[webhook] PEY_WEBHOOK_SECRET vacío: se acepta SIN verificar firma (solo desarrollo)");
    try {
      return { ok: true, payload: JSON.parse(rawBody), verified: false };
    } catch {
      return { ok: false, status: 400, error: "JSON inválido" };
    }
  }

  try {
    const payload = new Webhook(secret).verify(rawBody, h);
    return { ok: true, payload, verified: true };
  } catch (err) {
    if (!(err instanceof WebhookVerificationError)) {
      console.error("[webhook] error verificando firma", err instanceof Error ? err.message : err);
    }
    return { ok: false, status: 401, error: "Firma inválida" };
  }
}

// ---------- Payloads ----------

const metadataSchema = z.record(z.string(), z.unknown()).nullish();

const paymentReceivedSchema = z.object({
  type: z.enum(["codi.pn.payment_received", "codi.qr.payment_received"]),
  transactionId: z.string().min(1),
  // Pey manda null en los campos que no aplican (p. ej. bankAccountId: null), así que todo es nullish.
  codiQrId: z.string().nullish(), // solo QR
  amount: z.coerce.number().nullish(),
  datePaid: z.coerce.number().nullish(), // unix segundos
  numRef: z.coerce.string().nullish(),
  concept: z.string().nullish(),
  bankAccountId: z.string().nullish(),
  apiKeyId: z.string().nullish(),
  metadata: metadataSchema,
});
type PaymentReceived = z.infer<typeof paymentReceivedSchema>;

const bankAccountUpdatedSchema = z.object({
  type: z.literal("bank.account.updated"),
  bankAccountId: z.string().min(1),
  codiStatus: z.string().min(1),
});

/** Pey manda el evento plano; por si acaso aceptamos también { type, data: {...} }. */
function unwrap(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== "object") return {};
  const p = payload as Record<string, unknown>;
  if (p.data && typeof p.data === "object" && !Array.isArray(p.data)) {
    return { ...(p.data as Record<string, unknown>), type: p.type ?? (p.data as Record<string, unknown>).type };
  }
  return p;
}

/** Nuestro chargeId viaja en metadata.externalMetadata (docs) o directo en metadata. */
export function chargeIdFromMetadata(meta: PaymentReceived["metadata"]): string | undefined {
  if (!meta) return undefined;
  const ext = meta.externalMetadata;
  if (ext && typeof ext === "object" && typeof (ext as Record<string, unknown>).chargeId === "string") {
    return (ext as Record<string, string>).chargeId;
  }
  return typeof meta.chargeId === "string" ? meta.chargeId : undefined;
}

export type ProcessResult =
  | { status: "duplicate" }
  | { status: "ignored"; type: string }
  | { status: "unknown_charge"; type: string }
  | { status: "paid"; chargeId: string; summaryId: string }
  | { status: "already_paid"; chargeId: string }
  | { status: "duplicate_payment"; chargeId: string; summaryId: string }
  | { status: "bank_account_updated"; stores: number };

function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

/**
 * Aplica un evento ya verificado. Idempotente por eventId (header webhook-id): el WebhookEvent
 * se crea dentro de la misma transacción que los cambios. Además deduplica por transactionId
 * (el mismo pago puede llegar por webhook y por conciliación con eventIds distintos).
 */
export async function processPeyEvent(eventId: string, rawPayload: unknown): Promise<ProcessResult> {
  const existing = await db.webhookEvent.findUnique({ where: { peyEventId: eventId }, select: { id: true } });
  if (existing) return { status: "duplicate" };

  const event = unwrap(rawPayload);
  const type = typeof event.type === "string" ? event.type : "unknown";
  const payloadJson = (rawPayload ?? {}) as Prisma.InputJsonValue;

  try {
    // --- Pago recibido (push o QR) ---
    const pay = paymentReceivedSchema.safeParse(event);
    if (pay.success) {
      const e = pay.data;
      const chargeIdMeta = chargeIdFromMetadata(e.metadata);
      const or: Prisma.ChargeWhereInput[] = [{ peyTransactionId: e.transactionId }];
      // QR: el pago trae el id del QR (codiQrId), no un transactionId que conozcamos.
      if (e.codiQrId) or.push({ peyQrId: e.codiQrId });
      if (chargeIdMeta) or.push({ id: chargeIdMeta });

      return await db.$transaction(async (tx) => {
        await tx.webhookEvent.create({ data: { peyEventId: eventId, type, payload: payloadJson } });

        const locate = async () => {
          const byTx = await tx.charge.findUnique({ where: { peyTransactionId: e.transactionId } });
          const charge = byTx ?? (await tx.charge.findFirst({ where: { OR: or }, orderBy: { createdAt: "asc" } }));
          return { byTx, charge };
        };
        const first = await locate();
        if (!first.charge) {
          console.warn(`[webhook] ${type}: no hay Charge para transactionId=${e.transactionId}`);
          return { status: "unknown_charge", type } as const;
        }
        // Candado del resumen y relectura: el webhook y la conciliación pueden traer el mismo pago
        // (o dos pagos del mismo QR) a la vez; serializados, el segundo ve lo que escribió el primero.
        await lockSummary(tx, first.charge.summaryId);
        const { byTx, charge } = await locate();
        if (!charge) return { status: "unknown_charge", type } as const;
        if (charge.status === "PAID" && (byTx || !charge.peyTransactionId)) {
          return { status: "already_paid", chargeId: charge.id } as const;
        }

        if (e.amount != null && Math.abs(e.amount - Number(charge.amount)) > 0.005) {
          console.warn(`[webhook] monto distinto en Charge ${charge.id}: esperado ${charge.amount}, recibido ${e.amount}`);
        }
        const paidAt = peyPaidAt(e.datePaid, charge.createdAt);

        // El mismo cobro ya estaba pagado con OTRO transactionId (p. ej. un QR pagado dos veces):
        // cada pago real es una fila, así que registramos uno nuevo marcado como pago doble.
        if (charge.status === "PAID") {
          const amount = e.amount != null && e.amount > 0 ? e.amount.toFixed(2) : charge.amount;
          const dup = await tx.charge.create({
            data: {
              summaryId: charge.summaryId,
              kind: charge.kind,
              origin: charge.origin,
              amount,
              concept: charge.concept,
              numRef: e.numRef || charge.numRef,
              peyTransactionId: e.transactionId,
              status: "PAID",
              paidAt,
              duplicate: true,
              rawWebhook: payloadJson,
            },
          });
          console.warn(`[webhook] pago doble: Charge ${charge.id} ya estaba pagado; nuevo Charge ${dup.id} (transactionId=${e.transactionId})`);
          return { status: "duplicate_payment", chargeId: dup.id, summaryId: charge.summaryId } as const;
        }

        // Pago normal (aunque el cobro estuviera EXPIRED/CANCELLED: si el resumen no estaba pagado, cuenta).
        const r = await settleSummary(tx, charge.id, paidAt, payloadJson, { transactionId: e.transactionId });
        if (!r.settled) {
          return { status: "duplicate_payment", chargeId: charge.id, summaryId: charge.summaryId } as const;
        }
        return { status: "paid", chargeId: charge.id, summaryId: charge.summaryId } as const;
      });
    }

    // --- CLABE activada en CoDi: solo se guarda (Store no lleva el estado CoDi) ---
    const bank = bankAccountUpdatedSchema.safeParse(event);
    if (bank.success) {
      await db.webhookEvent.create({ data: { peyEventId: eventId, type, payload: payloadJson } });
      const stores = await db.store.count({ where: { peyBankAccountId: bank.data.bankAccountId } });
      console.log(`[webhook] CLABE ${bank.data.bankAccountId} -> ${bank.data.codiStatus} (${stores} tiendita(s))`);
      return { status: "bank_account_updated", stores };
    }

    // Un pago que no pudimos leer no se marca como procesado: respondemos error para que Pey reintente.
    if (type === "codi.pn.payment_received" || type === "codi.qr.payment_received") {
      console.error(`[webhook] ${type} con formato inesperado:`, pay.error.issues);
      throw new Error(`Evento ${type} con formato inesperado`);
    }

    // --- Cualquier otro evento: solo se guarda ---
    await db.webhookEvent.create({ data: { peyEventId: eventId, type, payload: payloadJson } });
    return { status: "ignored", type };
  } catch (err) {
    if (isUniqueViolation(err)) {
      // El mismo evento entregado dos veces en paralelo.
      const dup = await db.webhookEvent.findUnique({ where: { peyEventId: eventId }, select: { id: true } });
      if (dup) return { status: "duplicate" };
    }
    throw err;
  }
}
