// Autorización de los cron de Vercel: Authorization: Bearer ${CRON_SECRET}.
import "server-only";
import { timingSafeEqual } from "node:crypto";

/** null si pasa; si no, la respuesta de error lista para regresar. */
export function cronAuthError(request: Request): Response | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET no configurado" }, { status: 500 });
  const got = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (got.length !== want.length || !timingSafeEqual(got, want)) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }
  return null;
}
