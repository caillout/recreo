"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { registerOrder, undoOrder, type RegisterResult, type UndoResult } from "@/lib/orders";
import { ChargeError, closeSummaryNow, markSummaryPaidCash, payDemoCharge, sendSummaryCharge } from "@/lib/charges";
import { runDailyClose } from "@/lib/cierre";
import { db } from "@/lib/db";
import { getStore } from "@/lib/queries";
import { SESSION_COOKIE, gateEnabled, verifySessionToken } from "@/lib/session";

/** Cada acción vuelve a revisar la sesión: el proxy es solo un filtro optimista. */
async function requireStore() {
  if (gateEnabled()) {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!verifySessionToken(token)) redirect("/login?from=/tienda");
  }
  return getStore();
}

const orderSchema = z.object({
  childId: z.string().min(1).max(64),
  items: z.array(z.object({ productId: z.string().min(1).max(64), qty: z.number().int().min(1).max(20) })).max(40),
});

export async function registerOrderAction(input: { childId: string; items: { productId: string; qty: number }[] }): Promise<RegisterResult> {
  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "EMPTY", message: "El pedido no es válido." };
  const store = await requireStore();
  const result = await registerOrder(store.id, parsed.data.childId, parsed.data.items);
  refresh();
  return result;
}

export async function undoOrderAction(orderId: string): Promise<UndoResult> {
  if (typeof orderId !== "string" || orderId.length > 64) return { ok: false, message: "Pedido no válido." };
  const store = await requireStore();
  const result = await undoOrder(store.id, orderId);
  refresh();
  return result;
}

// ---------- Cierre del día y cobros ----------

export type ChargeActionResult = { ok: true; message: string } | { ok: false; message: string };

function errMessage(e: unknown): string {
  return e instanceof ChargeError ? e.message : "Algo falló. Intenta de nuevo en un momento.";
}

const id = z.string().min(1).max(64);

/** Cierra el día de toda la tiendita: un cobro CoDi por tutor con consumo. */
export async function closeDayAction(): Promise<ChargeActionResult> {
  const store = await requireStore();
  try {
    const r = await runDailyClose({ storeId: store.id });
    refresh();
    const parts = [`${r.sent} ${r.sent === 1 ? "cobro enviado" : "cobros enviados"} a celulares`];
    if (r.demo) parts.push(`${r.demo} de demostración`);
    if (r.failed) parts.push(`${r.failed} con problema (revisa abajo)`);
    return { ok: r.failed === 0, message: r.closed + r.sent + r.demo === 0 ? "No había nada pendiente por cobrar." : parts.join(" · ") };
  } catch (e) {
    console.error("[cierre]", e);
    return { ok: false, message: errMessage(e) };
  }
}

/** Cobrar ya a un solo tutor (sin cerrar el día de los demás). */
export async function chargeNowAction(summaryId: string): Promise<ChargeActionResult> {
  if (!id.safeParse(summaryId).success) return { ok: false, message: "Resumen no válido." };
  const store = await requireStore();
  try {
    const c = await closeSummaryNow(summaryId, { storeId: store.id, origin: "STORE" });
    refresh();
    return { ok: true, message: c.demo ? "Cobro de demostración creado (no sale a ningún banco)." : "Cobro enviado al celular del tutor." };
  } catch (e) {
    return { ok: false, message: errMessage(e) };
  }
}

/** Reenviar el push (solo si el anterior tiene 10 min o más; si no, se reutiliza). */
export async function resendAction(summaryId: string): Promise<ChargeActionResult> {
  if (!id.safeParse(summaryId).success) return { ok: false, message: "Resumen no válido." };
  const store = await requireStore();
  try {
    const c = await sendSummaryCharge(summaryId, "PUSH", "STORE", { scope: { storeId: store.id } });
    refresh();
    return { ok: true, message: c.reused ? "El cobro anterior sigue vigente; se puede reenviar 10 minutos después." : "Cobro reenviado al celular." };
  } catch (e) {
    return { ok: false, message: errMessage(e) };
  }
}

export async function cashAction(summaryId: string): Promise<ChargeActionResult> {
  if (!id.safeParse(summaryId).success) return { ok: false, message: "Resumen no válido." };
  const store = await requireStore();
  try {
    const r = await markSummaryPaidCash(summaryId, { storeId: store.id });
    refresh();
    return {
      ok: true,
      message: r.cancelledCharges > 0 ? "Marcado como pagado en efectivo. Si el tutor también paga el CoDi, aparecerá como pago doble para devolverlo." : "Marcado como pagado en efectivo.",
    };
  } catch (e) {
    return { ok: false, message: errMessage(e) };
  }
}

export async function demoPayAction(chargeId: string): Promise<ChargeActionResult> {
  if (!id.safeParse(chargeId).success) return { ok: false, message: "Cobro no válido." };
  const store = await requireStore();
  try {
    await payDemoCharge(chargeId, { storeId: store.id });
    refresh();
    return { ok: true, message: "Pago de demostración registrado." };
  } catch (e) {
    return { ok: false, message: errMessage(e) };
  }
}

export async function refundedAction(chargeId: string): Promise<ChargeActionResult> {
  if (!id.safeParse(chargeId).success) return { ok: false, message: "Cobro no válido." };
  const store = await requireStore();
  const r = await db.charge.updateMany({ where: { id: chargeId, duplicate: true, refundedAt: null, summary: { storeId: store.id } }, data: { refundedAt: new Date() } });
  refresh();
  return r.count === 1 ? { ok: true, message: "Marcado como devuelto." } : { ok: false, message: "Ese pago doble ya estaba marcado." };
}
