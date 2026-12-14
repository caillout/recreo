"use server";

import { refresh } from "next/cache";
import { ChargeError, sendSummaryCharge } from "@/lib/charges";
import { db } from "@/lib/db";

/** El tutor (o la tiendita) pide el QR de respaldo para el resumen de este cobro. */
export async function requestQrAction(chargeId: string): Promise<{ ok: boolean; message?: string }> {
  if (typeof chargeId !== "string" || chargeId.length > 64) return { ok: false, message: "Cobro no válido." };
  const c = await db.charge.findUnique({ where: { id: chargeId }, select: { summaryId: true } });
  if (!c) return { ok: false, message: "No encontramos ese cobro." };
  try {
    await sendSummaryCharge(c.summaryId, "QR", "TUTOR");
    refresh();
    return { ok: true };
  } catch (e) {
    return { ok: false, message: e instanceof ChargeError ? e.message : "No pudimos generar el QR. Intenta de nuevo." };
  }
}

/** Reenviar la notificación al celular (máx. una cada 10 min; si no, se reutiliza la vigente). */
export async function resendPushAction(chargeId: string): Promise<{ ok: boolean; message?: string }> {
  if (typeof chargeId !== "string" || chargeId.length > 64) return { ok: false, message: "Cobro no válido." };
  const c = await db.charge.findUnique({ where: { id: chargeId }, select: { summaryId: true } });
  if (!c) return { ok: false, message: "No encontramos ese cobro." };
  try {
    const r = await sendSummaryCharge(c.summaryId, "PUSH", "TUTOR");
    refresh();
    return { ok: true, message: r.reused ? "Tu cobro sigue vigente en tu banco. Podrás pedir otro en unos minutos." : "Listo, te lo volvimos a mandar." };
  } catch (e) {
    return { ok: false, message: e instanceof ChargeError ? e.message : "No pudimos reenviarlo. Usa el QR." };
  }
}
