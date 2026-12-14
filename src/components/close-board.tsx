"use client";

// Cierre del día de la tiendita: un cobro CoDi por tutor, su estado en vivo (el webhook de Pey
// lo marca pagado) y las salidas manuales: reenviar, efectivo, QR y pagos dobles por devolver.
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { BoardRow } from "@/lib/queries";
import { Logo, btn, cx, pesos } from "@/components/ui";
import {
  cashAction,
  chargeNowAction,
  closeDayAction,
  demoPayAction,
  refundedAction,
  resendAction,
  type ChargeActionResult,
} from "@/app/tienda/actions";

type Props = {
  storeName: string;
  beneficiary: string | null;
  nowIso: string;
  today: string;
  rows: BoardRow[];
  unpaid: BoardRow[];
  duplicates: { chargeId: string; amountCents: number; tutorName: string; dayKey: string; paidAt: string | null }[];
  totals: { openCents: number; chargedCents: number; paidCents: number };
};

const TZ = "America/Mexico_City";
const timeFmt = new Intl.DateTimeFormat("es-MX", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const dayLabel = (k: string) => dayFmt.format(new Date(`${k}T12:00:00Z`));

export function CloseBoard(props: Props) {
  const router = useRouter();
  const [toast, setToast] = useState<ChargeActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const open = props.rows.filter((r) => r.status === "OPEN");
  const waiting = props.rows.some((r) => r.status === "CHARGED") || props.unpaid.length > 0;

  // En vivo: cuando el banco confirma (webhook de Pey), la fila pasa a "Pagado" sola.
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [router, waiting]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  function run(fn: () => Promise<ChargeActionResult>) {
    startTransition(async () => setToast(await fn()));
  }

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b-2 border-tinta bg-tinta text-papel">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 sm:px-6">
          <Link href="/tienda" className={cx(btn.base, btn.light, btn.sm)}>
            ← Pedidos
          </Link>
          <div className="rounded-xl bg-papel px-2 py-1">
            <Logo size="sm" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-lg font-semibold leading-tight">Cierre del día</p>
            <p className="text-sm text-papel/70 first-letter:uppercase">{dayLabel(props.today)}</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
        {/* Tarjeta principal */}
        <section className="estampa overflow-hidden">
          <div className="grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6">
            <div>
              <h1 className="font-display text-3xl font-bold leading-tight">
                {open.length > 0 ? (
                  <>
                    Toca y a cada tutor le llega <span className="marcatextos">un solo cobro</span>
                  </>
                ) : (
                  "Todo el día ya está cobrado"
                )}
              </h1>
              <p className="mt-2 text-lg text-tinta-2">
                {open.length > 0
                  ? `${open.length} ${open.length === 1 ? "tutor" : "tutores"} · ${pesos(props.totals.openCents)} por cobrar. Cada quien recibe en su celular el detalle de lo que comieron sus hijos.`
                  : "Aquí ves en vivo quién ya pagó. El banco lo confirma solo; no hace falta pedir capturas."}
              </p>
              <p className="mt-2 text-sm text-tinta-3">
                Si nadie lo toca, Recreo cierra solo a las 3:30 pm. Cada cobro cae directo en: {props.beneficiary || "la cuenta registrada en pey (en la demo, la cuenta de prueba de pey)"}. Recreo nunca guarda el dinero.
              </p>
            </div>
            {open.length > 0 && (
              <button onClick={() => run(closeDayAction)} disabled={pending} className={cx(btn.base, btn.primary, "px-7 py-5 text-2xl")}>
                {pending ? "Mandando…" : "🔔 Cerrar el día"}
              </button>
            )}
          </div>
          <dl className="grid grid-cols-3 border-t-2 border-tinta text-center">
            <Stat label="Por cobrar" cents={props.totals.openCents} tone="bg-white" />
            <Stat label="Esperando pago" cents={props.totals.chargedCents} tone="bg-mango-claro" />
            <Stat label="Pagado hoy" cents={props.totals.paidCents} tone="bg-hoja-claro" />
          </dl>
        </section>

        {toast && (
          <p
            role="status"
            className={cx("estampa animate-rise px-4 py-3 font-semibold", toast.ok ? "bg-hoja-claro" : "bg-sandia-claro")}
          >
            {toast.ok ? "✓ " : "⚠️ "}
            {toast.message}
          </p>
        )}

        {props.duplicates.length > 0 && (
          <section className="estampa space-y-3 border-sandia bg-sandia-claro p-5">
            <h2 className="font-display text-xl font-bold">Pagos dobles por devolver</h2>
            <p className="text-sm">Alguien pagó dos veces el mismo día (por ejemplo, el QR y la notificación). Devuélvelo por transferencia o en efectivo y márcalo.</p>
            <ul className="space-y-2">
              {props.duplicates.map((d) => (
                <li key={d.chargeId} className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-tinta bg-white px-3 py-2">
                  <span className="font-bold">{d.tutorName}</span>
                  <span className="text-sm text-tinta-2">{dayLabel(d.dayKey)}</span>
                  <span className="ml-auto font-display text-lg font-bold">{pesos(d.amountCents)}</span>
                  <button onClick={() => run(() => refundedAction(d.chargeId))} disabled={pending} className={cx(btn.base, btn.light, btn.sm)}>
                    Ya lo devolví
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <RowsSection title="Hoy" rows={props.rows} empty="Todavía no hay pedidos hoy." pending={pending} run={run} />
        {props.unpaid.length > 0 && (
          <RowsSection
            title="Días anteriores sin pagar"
            hint="Mientras no se paguen, sus hijos no pueden pedir con Recreo."
            rows={props.unpaid}
            pending={pending}
            run={run}
            showDay
          />
        )}
      </main>
    </div>
  );
}

function Stat({ label, cents, tone }: { label: string; cents: number; tone: string }) {
  return (
    <div className={cx("border-r-2 border-tinta px-2 py-3 last:border-r-0", tone)}>
      <dt className="text-xs font-bold uppercase tracking-wide text-tinta-2">{label}</dt>
      <dd className="font-display text-2xl font-bold tabular">{pesos(cents)}</dd>
    </div>
  );
}

function RowsSection({
  title,
  hint,
  rows,
  empty,
  pending,
  run,
  showDay = false,
}: {
  title: string;
  hint?: string;
  rows: BoardRow[];
  empty?: string;
  pending: boolean;
  run: (fn: () => Promise<ChargeActionResult>) => void;
  showDay?: boolean;
}) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-display text-2xl font-bold">{title}</h2>
        {hint && <p className="text-tinta-2">{hint}</p>}
      </div>
      {rows.length === 0 ? (
        <p className="estampa p-5 text-tinta-2">{empty}</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.summaryId} className="estampa flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
              <div className="min-w-48 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-display text-xl font-semibold">
                  {r.tutorName}
                  {r.isJury && <span className="rounded-md border-2 border-tinta bg-uva-claro px-1.5 text-xs font-bold">⭐ Jurado</span>}
                  {r.isDemo && <span className="rounded-md border-2 border-dashed border-tinta-3 px-1.5 text-xs font-bold text-tinta-2">demo</span>}
                </p>
                <p className="text-sm text-tinta-2">
                  {r.children.join(", ")} · cel. ••{r.phoneTail}
                  {showDay && <span className="first-letter:uppercase"> · {dayLabel(r.dayKey)}</span>}
                </p>
              </div>
              <p className="font-display text-2xl font-bold tabular">{pesos(r.totalCents)}</p>
              <StatusBadge row={r} />
              <Actions row={r} pending={pending} run={run} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function StatusBadge({ row }: { row: BoardRow }) {
  const base = "inline-flex items-center gap-1.5 rounded-full border-2 border-tinta px-3 py-1 text-sm font-bold";
  if (row.status === "PAID")
    return (
      <span className={cx(base, "animate-pop bg-hoja-claro")}>
        ✓ Pagado {row.method === "CASH" ? "en efectivo" : "con CoDi"}
        {row.paidAt ? ` · ${timeFmt.format(new Date(row.paidAt))}` : ""}
      </span>
    );
  if (row.status === "OPEN") return <span className={cx(base, "bg-white")}>Día en curso</span>;
  const c = row.charge;
  if (c && c.status === "FAILED") return <span className={cx(base, "bg-sandia-claro")} title={c.error ?? ""}>⚠️ No salió</span>;
  if (c && c.status === "EXPIRED") return <span className={cx(base, "bg-sandia-claro")}>Venció sin pagar</span>;
  return (
    <span className={cx(base, "bg-mango-claro")}>
      <span className="size-2 animate-pulse rounded-full bg-mango ring-1 ring-tinta" /> Esperando pago
      {c ? ` · ${c.demo ? "demo" : c.kind === "PUSH" ? "al celular" : "QR"}` : ""}
    </span>
  );
}

function Actions({ row, pending, run }: { row: BoardRow; pending: boolean; run: (fn: () => Promise<ChargeActionResult>) => void }) {
  const small = cx(btn.base, btn.sm);
  if (row.status === "PAID") return null;
  if (row.status === "OPEN") {
    return (
      <button onClick={() => run(() => chargeNowAction(row.summaryId))} disabled={pending} className={cx(small, btn.primary)}>
        Cobrar ya
      </button>
    );
  }
  return (
    <div className="flex w-full flex-wrap gap-2 sm:w-auto">
      {row.isDemo ? (
        row.charge?.status === "PENDING" ? (
          <button onClick={() => run(() => demoPayAction(row.charge!.id))} disabled={pending} className={cx(small, btn.go)}>
            Simular pago (demo)
          </button>
        ) : (
          <button onClick={() => run(() => resendAction(row.summaryId))} disabled={pending} className={cx(small, btn.light)}>
            Cobrar otra vez (demo)
          </button>
        )
      ) : (
        <>
          <button onClick={() => run(() => resendAction(row.summaryId))} disabled={pending} className={cx(small, btn.light)}>
            Reenviar al celular
          </button>
          {row.charge && (
            <a href={`/pagar/${row.charge.id}`} target="_blank" className={cx(small, btn.light)}>
              Mostrar QR
            </a>
          )}
        </>
      )}
      <button onClick={() => run(() => cashAction(row.summaryId))} disabled={pending} className={cx(small, btn.light)}>
        Pagó en efectivo
      </button>
    </div>
  );
}
