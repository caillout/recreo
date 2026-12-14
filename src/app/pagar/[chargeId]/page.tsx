import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { AutoRefresh } from "@/components/auto-refresh";
import { QrImage } from "@/components/qr-image";
import { Logo, pesos } from "@/components/ui";
import { isDemoCharge } from "@/lib/charge-helpers";
import { db } from "@/lib/db";
import { toCents } from "@/lib/format";
import { QrButton, ResendButton } from "./pay-buttons";

export const metadata: Metadata = { title: "Pagar el resumen del día", robots: { index: false, follow: false } };

const dayFmt = new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const timeFmt = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", hour: "numeric", minute: "2-digit" });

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

  const byChild = new Map<string, { name: string; items: string[] }>();
  for (const o of s.orders) {
    const row = byChild.get(o.childId) ?? { name: o.child.firstName, items: [] };
    for (const i of o.items) row.items.push(`${i.emoji} ${i.qty > 1 ? `${i.qty}× ` : ""}${i.name}`);
    byChild.set(o.childId, row);
  }

  return (
    <>
      <AutoRefresh active={!paid} ms={4000} />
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
          {s.store.name} · Recibe: {s.store.beneficiaryName || "la cuenta registrada en pey"}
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
                  En la app de tu banco: <b>CoDi → Pagar con QR</b>. Desde este mismo celular, guarda el QR y súbelo desde tu galería.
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

    </>
  );
}
