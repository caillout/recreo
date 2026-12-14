// GET /api/cron/cierre — Vercel Cron, ~15:30 CDMX (Authorization: Bearer ${CRON_SECRET}).
// Cierra el día de HOY (CDMX) en todas las tienditas (y cualquier día anterior que se haya
// quedado abierto), manda un cobro CoDi por tutor, concilia con Pey y vence lo expirado.
import { runDailyClose } from "@/lib/cierre";
import { cronAuthError } from "@/lib/cron-auth";

export const maxDuration = 60;

export async function GET(request: Request) {
  const denied = cronAuthError(request);
  if (denied) return denied;
  const summary = await runDailyClose();
  return Response.json(summary);
}
