import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { AutoRefresh } from "@/components/auto-refresh";
import { QrImage } from "@/components/qr-image";
import { Logo, pesos } from "@/components/ui";
import { isDemoCharge } from "@/lib/charge-helpers";
import { reconcileOnView } from "@/lib/charges";
import { db } from "@/lib/db";
import { toCents } from "@/lib/format";
import { QrButton, ResendButton } from "./pay-buttons";

export const metadata: Metadata = { title: "Pagar el resumen del día", robots: { index: false, follow: false } };

const dayFmt = new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const timeFmt = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", hour: "numeric", minute: "2-digit" });
const secFmt = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

export default function PagarPage({ params }: PageProps<"/pagar/[chargeId]">) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-4 py-6">
      <Link href="/" className="self-center">
        <Logo />
      </Link>
      <Suspense fallback={<div className="estampa h-96 animate-pulse" />}>
        <Body params={params} />
      </Suspense>
      <p className="text-center text-sm text-tinta-2">Cobro CoDi a través de pey. Lo confirma tu banco, no una captura.</p>
    </main>
  );
}

async function Body({ params }: { params: PageProps<"/pagar/[chargeId]">["params"] }) {
  await connection();
  const { chargeId } = await params;
  if (!/^[a-z0-9]{20,40}$/i.test(chargeId)) notFound();
  // Respaldo del webhook: si el cobro sigue pendiente, le preguntamos a pey mientras el tutor mira.
  const head = await db.charge.findUnique({ where: { id: chargeId }, select: { summaryId: true, summary: { select: { status: true } } } });
  if (head && head.summary.status !== "PAID") await reconcileOnView({ summaryId: head.summaryId });
  const charge = await db.charge.findUnique({
    where: { id: chargeId },
    include: {
      summary: {
        include: {
          store: { select: { name: true, beneficiaryName: true } },
          orders: { where: { cancelledAt: null }, orderBy: { createdAt: "asc" }, include: { items: true, child: { select: { firstName: true } } } },
          charges: { where: { kind: "QR", status: "PENDING", qrString: { not: null } }, orderBy: { createdAt: "desc" }, take: 1 },
        },
      },
    },
  });
  if (!charge) notFound();
  const s = charge.summary;
  const now = new Date();
  const demo = isDemoCharge(charge);
  const liveQr = s.charges.find((q) => q.expiresAt && q.expiresAt > now);
  const paid = s.status === "PAID";

  // Bitácora: lo que pasó con este resumen en pey, con horas reales (sirve al jurado para ver la integración).
  const allCharges = await db.charge.findMany({ where: { summaryId: s.id }, orderBy: { createdAt: "asc" } });
  const events = await db.webhookEvent.findMany({
    where: { OR: allCharges.flatMap((c) => [c.peyTransactionId, c.peyQrId].filter((x): x is string => !!x).map((id) => ({ payload: { path: ["transactionId"], equals: id } }))) },
    select: { peyEventId: true, type: true, processedAt: true, payload: true },
  });
  const log: { at: Date; text: string; ok?: boolean; strong?: boolean }[] = [];
  for (const c of allCharges) {
    const what = c.kind === "PUSH" ? "Cobro CoDi al celular (POST /codi/pn)" : "QR CoDi de respaldo (POST /codi/qr)";
    if (isDemoCharge(c)) log.push({ at: c.createdAt, text: `${what}: demostración, no se manda a pey` });
    else if (c.status === "FAILED") log.push({ at: c.createdAt, text: `${what}: pey lo rechazó (${c.errorMessage ?? "error"})` });
    else log.push({ at: c.createdAt, text: `${what}: pey lo envió a tu banco${c.peyTransactionId ? ` · folio ${c.peyTransactionId.slice(-6)}` : ""}` });
  }
  for (const e of events) {
    const viaReconcile = e.peyEventId.startsWith("reconcile:");
    const txId = (e.payload as { transactionId?: string } | null)?.transactionId;
    const dup = allCharges.find((c) => c.duplicate && c.peyTransactionId === txId);
    const base = viaReconcile
      ? "Recreo consultó a pey (GET /transaction): pagado"
      : `Webhook firmado de pey: ${e.type === "codi.qr.payment_received" ? "pago con QR" : "pago al celular"} recibido`;
    log.push({
      at: e.processedAt,
      ok: !dup,
      text: dup ? `${base}. Es un segundo pago del mismo día: la tiendita te devuelve ${pesos(toCents(dup.amount))}` : base,
    });
  }
  for (const c of allCharges) {
    if (c.duplicate && c.refundedAt) log.push({ at: c.refundedAt, ok: true, text: `La tiendita marcó como devuelto el segundo pago de ${pesos(toCents(c.amount))}` });
  }
  if (s.status === "PAID" && s.method === "CODI" && s.paidAt) log.push({ at: s.paidAt, ok: true, strong: true, text: "Tu banco pagó el cobro CoDi: resumen del día pagado ✓" });
  if (s.status === "PAID" && s.method === "CASH" && s.paidAt) log.push({ at: s.paidAt, ok: true, text: "La tiendita registró el pago en efectivo" });
  log.sort((a, b) => a.at.getTime() - b.at.getTime());

  const byChild = new Map<string, { name: string; items: string[] }>();
  for (const o of s.orders) {
    const row = byChild.get(o.childId) ?? { name: o.child.firstName, items: [] };
    for (const i of o.items) row.items.push(`${i.emoji} ${i.qty > 1 ? `${i.qty}× ` : ""}${i.name}`);
    byChild.set(o.childId, row);
  }

  return (
    <>
      {/* Pagado: sigue refrescando 3 min para que se vean los avisos que llegan después (p. ej. un segundo pago). */}
      <AutoRefresh active={!paid || (!!s.paidAt && now.getTime() - s.paidAt.getTime() < 3 * 60_000)} ms={4000} />
      <section className="estampa overflow-hidden">
        <div className={paid ? "bg-hoja-claro p-6 text-center" : "bg-mango-claro p-6 text-center"}>
          {paid ? (
            <div className="animate-pop">
              <p className="text-6xl" aria-hidden>
                🎉
              </p>
              <p className="mt-2 font-display text-4xl font-bold">¡Pagado!</p>
              <p className="mt-1 font-display text-2xl font-semibold tabular">{pesos(toCents(s.total))}</p>
              <p className="mt-1 text-lg">
                {s.method === "CASH" ? "Se registró tu pago en efectivo" : "Tu banco confirmó el pago con CoDi"}
                {s.paidAt ? ` a las ${timeFmt.format(s.paidAt)}` : ""}
              </p>
            </div>
          ) : (
            <>
              <p className="text-sm font-bold uppercase tracking-wide text-tinta-2">Resumen del {dayFmt.format(new Date(`${s.dayKey}T12:00:00Z`))}</p>
              <p className="mt-1 font-display text-6xl font-bold tabular">{pesos(toCents(s.total))}</p>
              <p className="mt-1 text-tinta-2">Un solo cobro por todo el día · sin comisiones</p>
            </>
          )}
        </div>
        <ul className="divide-y-2 divide-dashed divide-linea border-t-2 border-tinta">
          {[...byChild.values()].map((c) => (
            <li key={c.name} className="px-5 py-3">
              <p className="font-display text-lg font-semibold">{c.name}</p>
              <p className="text-tinta-2">{c.items.join(" · ")}</p>
            </li>
          ))}
        </ul>
        <p className="border-t-2 border-tinta bg-papel px-5 py-3 text-sm text-tinta-2">
          {s.store.name} · Recibe: {s.store.beneficiaryName || "la cuenta pey del equipo (tu banco muestra el nombre del titular)"}
          <span className="mt-1 block text-xs">
            El dinero va directo a la cuenta bancaria de la tiendita; Recreo nunca lo guarda.
            {s.store.beneficiaryName ? "" : " En esta demostración se cobra a la cuenta de prueba de pey."}
          </span>
        </p>
      </section>

      {!paid && demo && (
        <p className="estampa bg-papel-2 p-5 text-center">
          Este es un cobro de <b>demostración</b>: no se manda a ningún banco. La tiendita puede simular el pago desde “Cierre del día”.
        </p>
      )}

      {!paid && !demo && (
        <section className="estampa space-y-5 p-5">
          {charge.kind === "PUSH" && charge.peyTransactionId && (
            <div className="space-y-2">
              <p className="font-display text-xl font-bold">1. Revisa tu banco</p>
              <p>
                Te llegó una notificación de cobro CoDi. Si no la ves, abre la app de tu banco → <b>CoDi</b> → <b>Cobros pendientes</b>.
              </p>
              <ResendButton chargeId={charge.id} />
            </div>
          )}
          <div className="space-y-3">
            <p className="font-display text-xl font-bold">{charge.kind === "PUSH" ? "2. ¿No te llegó? Paga con QR" : "Paga con QR"}</p>
            {liveQr?.qrString ? (
              <>
                <QrImage value={liveQr.qrString} downloadName={`recreo-${s.dayKey}.png`} />
                <p className="text-sm text-tinta-2">
                  En la app de tu banco: <b>CoDi → Pagar con QR</b>. Desde este mismo celular, guarda el QR y súbelo desde tu galería. Si tu banco aún
                  no tiene CoDi activo, búscalo como “CoDi” o “Cobrar y pagar con QR”: se activa en un par de minutos.
                </p>
              </>
            ) : (
              <QrButton chargeId={charge.id} />
            )}
          </div>
          <p className="flex items-center gap-2 text-sm text-tinta-2">
            <span className="size-2 animate-pulse rounded-full bg-mango ring-1 ring-tinta" /> Esta página cambia sola a “Pagado” cuando tu banco confirma.
          </p>
        </section>
      )}

      {log.length > 0 && (
        <details className="estampa p-5" open={paid}>
          <summary className="cursor-pointer font-display text-lg font-bold">🧾 Bitácora del cobro con pey</summary>
          <ol className="mt-3 space-y-2 border-l-2 border-dashed border-tinta pl-4">
            {log.map((l, i) => (
              <li key={i} className={`relative text-sm ${l.strong ? "font-bold" : ""}`}>
                <span className={`absolute -left-[1.42rem] top-1 size-3 rounded-full border-2 border-tinta ${l.ok ? "bg-hoja" : "bg-mango"}`} />
                <span className="font-mono text-tinta-2">{secFmt.format(l.at)}</span> · {l.text}
              </li>
            ))}
          </ol>
        </details>
      )}
    </>
  );
}
