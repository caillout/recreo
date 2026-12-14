"use server";

import { refresh } from "next/cache";
import { ChargeError, closeSummaryNow } from "@/lib/charges";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/format";
import { deleteTutorData, rotateTutorToken, tutorByToken, updateChildRules } from "@/lib/tutors";

export async function updateRulesAction(token: string, childId: string, input: { dailyLimit: number; blocked: string[] }) {
  const r = await updateChildRules(token, childId, input);
  if (r.ok) refresh();
  return r;
}

export async function deleteDataAction(token: string) {
  return deleteTutorData(token);
}

/** Modo jurado: cierra y manda YA el cobro de hoy de este tutor (sin esperar al cierre de la tiendita). */
export async function chargeMeNowAction(token: string): Promise<{ ok: boolean; message: string; chargeId?: string }> {
  const tutor = await tutorByToken(token);
  if (!tutor) return { ok: false, message: "Link no válido." };
  if (!tutor.isJury) return { ok: false, message: "Tu cobro sale al cerrar la tiendita." };
  const s = await db.dailySummary.findUnique({ where: { tutorId_dayKey: { tutorId: tutor.id, dayKey: todayKey() } }, select: { id: true } });
  if (!s) return { ok: false, message: "Todavía no hay pedidos hoy. Primero registra uno en la tablet de la tiendita." };
  try {
    const c = await closeSummaryNow(s.id, { tutorId: tutor.id, origin: "TUTOR" });
    refresh();
    return { ok: true, message: "¡Listo! Revisa tu celular: te llegó el cobro CoDi.", chargeId: c.id };
  } catch (e) {
    return { ok: false, message: e instanceof ChargeError ? e.message : "No pudimos mandar el cobro. Intenta de nuevo." };
  }
}

export async function rotateLinkAction(token: string) {
  return rotateTutorToken(token);
}
