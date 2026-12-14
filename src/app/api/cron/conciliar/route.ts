// GET /api/cron/conciliar — Vercel Cron, ~7:00 CDMX (Authorization: Bearer ${CRON_SECRET}).
// Antes de que abra la tiendita: cierra días ANTERIORES que se hayan quedado abiertos (si el
// cron de la tarde no corrió), concilia con Pey los pagos cuyo webhook no llegó y vence lo
// expirado. NO cierra el día de hoy.
import { runDailyClose } from "@/lib/cierre";
import { cronAuthError } from "@/lib/cron-auth";

export const maxDuration = 60;

export async function GET(request: Request) {
  const denied = cronAuthError(request);
  if (denied) return denied;
  const summary = await runDailyClose({ closeToday: false });
  return Response.json(summary);
}
