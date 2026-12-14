// Cierre del día: lo corren el cron (/api/cron/cierre) y el botón "Cerrar el día" de la tiendita.
// 1) Cierra los días pendientes (hoy y cualquier día anterior que se haya quedado abierto) y manda
//    un cobro CoDi por tutor.
// 2) Concilia con Pey (GET /transaction) por si algún webhook no llegó, y vence lo que expiró.
import "server-only";
import { closeDay, expireStaleCharges, type ChargeDeps, type CloseDaySummary } from "@/lib/charges";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/format";

export type DailyCloseSummary = {
  today: string;
  days: CloseDaySummary[];
  closed: number;
  sent: number;
  demo: number;
  failed: number;
  reconciled: number;
  expired: number;
};

/**
 * @param opts.storeId   solo esa tiendita (botón de la tiendita); sin él, todas (cron).
 * @param opts.closeToday false = no cierra hoy, solo días anteriores que quedaron abiertos
 *                        (cron de la mañana: no debe cerrar el día que apenas empieza).
 */
export async function runDailyClose(
  opts: { storeId?: string; now?: Date; closeToday?: boolean; deps?: ChargeDeps } = {},
): Promise<DailyCloseSummary> {
  const now = opts.now ?? new Date();
  const today = todayKey(now);
  const closeToday = opts.closeToday ?? true;

  // Días con resúmenes abiertos con consumo (o cerrados sin cobro que haya salido), por tiendita.
  const pending = await db.dailySummary.findMany({
    where: {
      ...(opts.storeId ? { storeId: opts.storeId } : {}),
      dayKey: closeToday ? { lte: today } : { lt: today },
      OR: [
        { status: "OPEN", total: { gt: 0 } },
        { status: "CHARGED", charges: { none: { status: { not: "FAILED" } } } },
      ],
    },
    distinct: ["storeId", "dayKey"],
    orderBy: [{ storeId: "asc" }, { dayKey: "asc" }],
    select: { storeId: true, dayKey: true },
  });

  const days: CloseDaySummary[] = [];
  for (const p of pending) {
    const r = await closeDay(p.storeId, p.dayKey, now, { deps: opts.deps });
    days.push(r);
    if (r.stoppedEarly) break; // Pey pidió esperar: lo demás sale en la siguiente corrida
  }

  const { reconciled, expired } = await expireStaleCharges(now, { storeId: opts.storeId, deps: opts.deps });

  const sum = (k: "closed" | "sent" | "demo" | "failed") => days.reduce((s, d) => s + d[k], 0);
  return { today, days, closed: sum("closed"), sent: sum("sent"), demo: sum("demo"), failed: sum("failed"), reconciled, expired };
}
