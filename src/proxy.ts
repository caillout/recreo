import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, gateEnabled, verifySessionToken } from "@/lib/session";

// Candado de la tiendita: solo protege la tablet (/tienda/*) y sus rutas API.
// Todo lo del tutor (/t/<token>, /registro), el pago (/pagar/*), el webhook de Pey, el cron,
// /privacidad y la portada quedan públicos. Cada server action vuelve a revisar la sesión.
export function proxy(request: NextRequest) {
  if (!gateEnabled()) return NextResponse.next();
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (verifySessionToken(token)) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  url.searchParams.set("from", request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/tienda/:path*", "/api/tienda/:path*"],
};
