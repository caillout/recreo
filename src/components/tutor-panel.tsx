"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { TutorDay, TutorView } from "@/lib/tutors";
import { CATEGORY_LABEL, type Category } from "@/lib/rules";
import { CategoryToggles, LimitPicker } from "@/components/rules-editor";
import { LimitBar, btn, cx, gradeLabel, pesos } from "@/components/ui";
import { chargeMeNowAction, deleteDataAction, rotateLinkAction, updateRulesAction } from "@/app/t/[token]/actions";

const TZ = "America/Mexico_City";
const dayFmt = new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const timeFmt = new Intl.DateTimeFormat("es-MX", { timeZone: TZ, hour: "numeric", minute: "2-digit" });

function dayLabel(dayKey: string) {
  return dayFmt.format(new Date(`${dayKey}T12:00:00Z`));
}

type Props = { view: TutorView; token: string; link: string; isNew: boolean; nowIso: string; tabletPassword: string | null };

export function TutorPanel({ view, token, link, isNew, nowIso, tabletPassword }: Props) {
  const router = useRouter();
  const watching = view.today?.status === "CHARGED" || view.unpaid.length > 0;

  // Se actualiza solo: cada pedido de la tiendita y el pago (cuando el banco avisa) aparecen sin recargar.
  useEffect(() => {
    const t = setInterval(() => router.refresh(), watching ? 6000 : 20000);
    return () => clearInterval(t);
  }, [router, watching]);

  const names = view.children.map((c) => c.firstName);

  return (
    <div className="space-y-5">
      <header>
        <p className="text-tinta-2">{view.store.name}</p>
        <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">Hola, {view.tutor.name}</h1>
      </header>

      {isNew && <WelcomeCard link={link} jury={view.tutor.isJury} />}
      {view.tutor.isJury && <JuryCard view={view} token={token} tabletPassword={tabletPassword} />}

      {view.duplicates.map((d) => (
        <div key={d.id} role="alert" className="rounded-2xl border-2 border-sandia bg-sandia-claro p-4 shadow-[3px_3px_0_var(--color-sandia)]">
          <p className="font-display text-lg font-bold">Pagaste dos veces el {dayLabel(d.dayKey)}</p>
          <p className="mt-1 text-tinta-2">
            Te llegaron dos cobros del mismo día y pagaste los dos. La tiendita te tiene que devolver {pesos(d.amountCents)}: ya lo ve en su
            cierre del día. Pídeselo en efectivo o pásale tu CLABE.
          </p>
        </div>
      ))}

      {view.unpaid.map((d) => (
        <UnpaidBanner key={d.id} day={d} names={names} />
      ))}

      <TodayCard view={view} nowIso={nowIso} />

      <section className="space-y-3" aria-labelledby="reglas">
        <h2 id="reglas" className="font-display text-2xl font-bold">
          Tus reglas
        </h2>
        {view.children.map((c) => (
          <RulesCard key={c.id} child={c} token={token} jury={view.tutor.isJury} />
        ))}
      </section>

      <History days={view.history} />

      <LinkSafety token={token} />

      <DangerZone token={token} />
    </div>
  );
}

function StatusPill({ day }: { day: TutorDay }) {
  if (day.status === "PAID")
    return (
      <span className="inline-flex items-center gap-1 rounded-full border-2 border-tinta bg-hoja-claro px-2.5 py-0.5 text-sm font-bold">
        ✓ Pagado{day.method === "CASH" ? " en efectivo" : " con CoDi"}
      </span>
    );
  if (day.status === "CHARGED")
    return <span className="inline-flex items-center gap-1 rounded-full border-2 border-tinta bg-mango-claro px-2.5 py-0.5 text-sm font-bold">🔔 Cobro enviado</span>;
  return <span className="inline-flex items-center gap-1 rounded-full border-2 border-tinta bg-white px-2.5 py-0.5 text-sm font-bold">Día en curso</span>;
}

function PayButton({ day }: { day: TutorDay }) {
  if (!day.charge) return null;
  if (day.charge.demo) {
    return <p className="rounded-xl bg-papel px-3 py-2 text-sm text-tinta-2">Tutor de demostración: este cobro no se envía a ningún banco.</p>;
  }
  return (
    <a href={`/pagar/${day.charge.id}`} className={cx(btn.base, btn.go, btn.lg, "w-full")}>
      Pagar {pesos(day.totalCents)} con CoDi
    </a>
  );
}

function UnpaidBanner({ day, names }: { day: TutorDay; names: string[] }) {
  return (
    <section className="estampa animate-rise space-y-3 border-sandia bg-sandia-claro p-5" role="alert">
      <p className="font-display text-2xl font-bold">Falta pagar {pesos(day.totalCents)}</p>
      <p>
        Es el resumen del {dayLabel(day.dayKey)}. Mientras no se pague, {names.join(" y ")} no {names.length > 1 ? "pueden" : "puede"} pedir con Recreo (en efectivo sí).
      </p>
      <PayButton day={day} />
    </section>
  );
}

function TodayCard({ view, nowIso }: { view: TutorView; nowIso: string }) {
  const day = view.today;
  const byChild = new Map(day?.byChild.map((b) => [b.childId, b]) ?? []);
  return (
    <section className="estampa overflow-hidden" aria-labelledby="hoy">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-tinta bg-mango-claro px-5 py-4">
        <div>
          <h2 id="hoy" className="font-display text-2xl font-bold">
            Lo que comió hoy
          </h2>
          <p className="text-sm text-tinta-2 first-letter:uppercase">{dayLabel(view.todayKey)}</p>
        </div>
        {day && <StatusPill day={day} />}
      </div>
      <div className="divide-y-2 divide-dashed divide-linea">
        {view.children.map((c) => {
          const b = byChild.get(c.id);
          return (
            <div key={c.id} className="space-y-3 px-5 py-4">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-display text-xl font-semibold">
                  {c.firstName} <span className="text-sm font-normal text-tinta-2">{gradeLabel(c.grade, c.group)}</span>
                </p>
                <p className="font-display text-xl font-bold tabular">{pesos(c.spentTodayCents)}</p>
              </div>
              {b && b.items.length > 0 ? (
                <ul className="space-y-1">
                  {b.items.map((i, k) => (
                    <li key={k} className="flex items-center gap-2">
                      <span className="text-2xl" aria-hidden>
                        {i.emoji}
                      </span>
                      <span className="font-semibold">
                        {i.qty > 1 ? `${i.qty}× ` : ""}
                        {i.name}
                      </span>
                      <span className="ml-auto text-sm text-tinta-3">{timeFmt.format(new Date(i.at))}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-tinta-2">Todavía no ha pedido nada hoy.</p>
              )}
              <div>
                <LimitBar spentCents={c.spentTodayCents} limitCents={c.dailyLimitCents} className="h-3" />
                <p className="mt-1 text-xs font-semibold text-tinta-2">
                  {pesos(c.spentTodayCents)} de su tope de {pesos(c.dailyLimitCents)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      <div className="space-y-3 border-t-2 border-tinta bg-papel px-5 py-4">
        {!day || day.status === "OPEN" ? (
          <p>
            <b>Total hasta ahora: {pesos(day?.totalCents ?? 0)}.</b> Al cerrar la tiendita te llega un solo cobro CoDi a tu celular
            {new Date(nowIso).getUTCHours() < 21 ? " esta tarde" : ""}. Tú lo apruebas en la app de tu banco y tienes hasta mañana a mediodía.
          </p>
        ) : day.status === "CHARGED" ? (
          <>
            <p>
              <b>Te enviamos el cobro de hoy por {pesos(day.totalCents)}.</b> Ábrelo en tu banco: <i>CoDi → cobros pendientes</i>; tienes hasta mañana a mediodía. Si no te llegó o no tienes CoDi activo, usa el botón y paga con QR:
            </p>
            <PayButton day={day} />
            <p className="flex items-center gap-2 text-sm text-tinta-2">
              <span className="size-2 animate-pulse rounded-full bg-mango" /> Esta página se actualiza sola cuando tu banco confirma el pago.
            </p>
          </>
        ) : (
          <p className="font-semibold">✓ Pagado. ¡Gracias! Mañana empieza un nuevo resumen.</p>
        )}
      </div>
    </section>
  );
}

function RulesCard({ child, token, jury }: { child: TutorView["children"][number]; token: string; jury: boolean }) {
  const [editing, setEditing] = useState(false);
  const [limit, setLimit] = useState(child.dailyLimitCents / 100);
  const [blocked, setBlocked] = useState<Category[]>(child.blocked);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    setError(null);
    startTransition(async () => {
      const r = await updateRulesAction(token, child.id, { dailyLimit: limit, blocked });
      if (r.ok) setEditing(false);
      else setError(r.error);
    });
  }

  return (
    <div className="estampa space-y-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-xl font-semibold">{child.firstName}</p>
          <p className="text-tinta-2">
            Tope diario <b className="text-tinta">{pesos(child.dailyLimitCents)}</b>
          </p>
          <p className="mt-1 flex flex-wrap gap-1.5">
            {child.blocked.length === 0 ? (
              <span className="text-sm text-tinta-2">Puede comprar de todo</span>
            ) : (
              child.blocked.map((c) => (
                <span key={c} className="rounded-full border-2 border-dashed border-sandia px-2 text-sm font-bold text-sandia">
                  🚫 {CATEGORY_LABEL[c]}
                </span>
              ))
            )}
          </p>
        </div>
        {!editing && (
          <button onClick={() => setEditing(true)} className={cx(btn.base, btn.light, btn.sm)}>
            Cambiar
          </button>
        )}
      </div>
      {editing && (
        <div className="space-y-5 border-t-2 border-dashed border-linea pt-4">
          <LimitPicker value={limit} onChange={setLimit} jury={jury} name={child.firstName} />
          <CategoryToggles value={blocked} onChange={setBlocked} name={child.firstName} />
          {error && <p className="rounded-xl border-2 border-sandia bg-sandia-claro px-3 py-2 font-semibold">{error}</p>}
          <div className="flex gap-2">
            <button onClick={() => setEditing(false)} className={cx(btn.base, btn.light, btn.md)}>
              Cancelar
            </button>
            <button onClick={save} disabled={pending} className={cx(btn.base, btn.go, btn.md, "flex-1")}>
              {pending ? "Guardando…" : "Guardar reglas"}
            </button>
          </div>
          <p className="text-sm text-tinta-2">Aplica desde el siguiente pedido. Lo que ya se pidió hoy no cambia.</p>
        </div>
      )}
    </div>
  );
}

function History({ days }: { days: TutorDay[] }) {
  if (days.length === 0) return null;
  return (
    <section className="space-y-3" aria-labelledby="historial">
      <h2 id="historial" className="font-display text-2xl font-bold">
        Días anteriores
      </h2>
      <ul className="estampa divide-y-2 divide-dashed divide-linea overflow-hidden">
        {days.map((d) => (
          <li key={d.id} className="px-5 py-3">
            <details>
              <summary className="flex cursor-pointer list-none items-center gap-3">
                <span className="flex-1 font-semibold first-letter:uppercase">{dayLabel(d.dayKey)}</span>
                <span className="font-display text-lg font-bold tabular">{pesos(d.totalCents)}</span>
                <StatusPill day={d} />
              </summary>
              <ul className="mt-2 space-y-1 text-sm">
                {d.byChild.map((b) => (
                  <li key={b.childId}>
                    <b>{b.firstName}:</b> {b.items.map((i) => `${i.emoji} ${i.qty > 1 ? `${i.qty}× ` : ""}${i.name}`).join(" · ")}
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

function WelcomeCard({ link, jury }: { link: string; jury: boolean }) {
  const [copied, setCopied] = useState(false);
  const wa = `https://wa.me/?text=${encodeURIComponent(`Mi link de Recreo (lo que comió hoy y el cobro del día): ${link}`)}`;
  return (
    <section className="estampa animate-pop space-y-3 bg-hoja-claro p-5">
      <p className="font-display text-2xl font-bold">🎉 ¡Listo, ya está registrado!</p>
      <p>
        Este es tu <b>link privado</b>: con él ves lo que comió, cambias las reglas y pagas. Guárdalo; no necesitas contraseña.
        {jury ? " (Modo jurado: síguelo en esta misma pestaña.)" : ""}
      </p>
      <p className="break-all rounded-xl border-2 border-tinta bg-white px-3 py-2 font-mono text-sm">{link}</p>
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}
          className={cx(btn.base, btn.light, btn.md)}
        >
          {copied ? "✓ Copiado" : "Copiar link"}
        </button>
        <a href={wa} target="_blank" rel="noopener noreferrer" className={cx(btn.base, btn.go, btn.md)}>
          Mandármelo por WhatsApp
        </a>
      </div>
    </section>
  );
}

function JuryCard({ view, token, tabletPassword }: { view: TutorView; token: string; tabletPassword: string | null }) {
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const kid = view.children[0];
  const day = view.today;
  const step = !day || day.totalCents === 0 ? 1 : day.status === "OPEN" ? 2 : day.status === "CHARGED" ? 3 : 4;
  const steps = [
    `La tiendita registra lo que pide ${kid?.firstName ?? "tu niño"}`,
    "Te mandamos el cobro CoDi",
    "Lo pagas desde tu banco",
    "Recreo lo marca pagado solo",
  ];
  return (
    <section className="estampa space-y-4 bg-uva-claro p-5">
      <div>
        <p className="font-display text-2xl font-bold">⭐ Tu prueba de jurado</p>
        <p className="text-tinta-2">Todo es real: un cobro CoDi de unos centavos a tu celular.</p>
      </div>
      <ol className="grid gap-2 sm:grid-cols-4">
        {steps.map((t, i) => (
          <li
            key={t}
            className={cx(
              "rounded-xl border-2 border-tinta px-3 py-2 text-sm font-bold",
              i + 1 < step ? "bg-hoja-claro" : i + 1 === step ? "bg-mango shadow-estampa-sm" : "bg-white text-tinta-3",
            )}
          >
            {i + 1 < step ? "✓ " : `${i + 1}. `}
            {t}
          </li>
        ))}
      </ol>

      {step === 1 && kid && (
        <div className="space-y-2">
          <a href={`/tienda?nino=${kid.id}`} target="_blank" className={cx(btn.base, btn.primary, btn.lg, "w-full")}>
            🛒 Abrir la tiendita con {kid.firstName}
          </a>
          <p className="text-sm">
            Se abre la tablet con <b>{kid.firstName}</b> y la <b>⭐ Prueba del jurado ($0.01)</b> ya en el carrito: toca “Registrar pedido”. Prueba también algo
            que bloqueaste o que pase su tope.
            {tabletPassword ? (
              <>
                {" "}
                Contraseña de la tablet: <code className="rounded bg-white px-1.5 py-0.5 font-bold">{tabletPassword}</code>
              </>
            ) : null}
          </p>
          <p className="text-sm text-tinta-2">Vuelve a esta pestaña: el pedido aparece aquí solo.</p>
        </div>
      )}
      {step === 2 && (
        <button
          onClick={() => startTransition(async () => setMsg(await chargeMeNowAction(token)))}
          disabled={pending}
          className={cx(btn.base, btn.primary, btn.lg, "w-full")}
        >
          {pending ? "Mandando a tu celular…" : "🔔 Mandarme el cobro ahora"}
        </button>
      )}
      {step === 2 && <p className="text-sm text-tinta-2">En una escuela real sale solo al cerrar la tiendita, una vez al día.</p>}
      {step === 3 && day && day.charge?.status === "FAILED" && (
        <button
          onClick={() => startTransition(async () => setMsg(await chargeMeNowAction(token)))}
          disabled={pending}
          className={cx(btn.base, btn.primary, btn.md, "w-full")}
        >
          {pending ? "Reintentando…" : "El cobro no salió: intentar de nuevo"}
        </button>
      )}
      {step === 3 && day && (
        <div className="space-y-2">
          <p className="font-semibold">🔔 Revisa tu banco: CoDi → cobros pendientes. ¿No te llegó o no tienes CoDi? Paga con QR:</p>
          <PayButton day={day} />
        </div>
      )}
      {step === 4 && <p className="animate-pop font-display text-xl font-bold">🎉 ¡Listo! Tu banco confirmó el pago y Recreo lo marcó solo.</p>}
      {msg && <p className={cx("rounded-xl border-2 border-tinta px-3 py-2 font-semibold", msg.ok ? "bg-hoja-claro" : "bg-sandia-claro")}>{msg.message}</p>}
    </section>
  );
}

function LinkSafety({ token }: { token: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  function rotate() {
    startTransition(async () => {
      const r = await rotateLinkAction(token);
      if (r.ok) router.replace(`/t/${r.token}?nuevo=1`);
    });
  }
  return (
    <section className="rounded-2xl border-2 border-dashed border-tinta-3 p-5">
      <p className="font-display text-lg font-semibold">🔒 Tu link es tu llave</p>
      <p className="text-sm text-tinta-2">
        Quien tenga este link ve lo que come tu hijo y puede cambiar sus reglas. Si lo compartiste por error, genera uno nuevo: el anterior deja de servir.
      </p>
      {!confirming ? (
        <button onClick={() => setConfirming(true)} className="mt-3 font-bold underline underline-offset-2">
          Generar un link nuevo
        </button>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={() => setConfirming(false)} className={cx(btn.base, btn.light, btn.sm)}>
            Cancelar
          </button>
          <button onClick={rotate} disabled={pending} className={cx(btn.base, btn.dark, btn.sm)}>
            {pending ? "Generando…" : "Sí, generar link nuevo"}
          </button>
        </div>
      )}
    </section>
  );
}

function DangerZone({ token }: { token: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  function del() {
    startTransition(async () => {
      const r = await deleteDataAction(token);
      if (r.ok) router.push("/?borrado=1");
      else setError(r.error);
    });
  }
  return (
    <section className="rounded-2xl border-2 border-dashed border-tinta-3 p-5">
      <p className="font-display text-lg font-semibold">Borrar mis datos</p>
      <p className="text-sm text-tinta-2">Borra a tus hijos, sus pedidos y tu historial de Recreo. No se puede deshacer.</p>
      {error && <p className="mt-2 rounded-xl border-2 border-sandia bg-sandia-claro px-3 py-2 text-sm font-semibold">{error}</p>}
      {!confirming ? (
        <button onClick={() => setConfirming(true)} className="mt-3 font-bold text-sandia underline underline-offset-2">
          Quiero borrar mis datos
        </button>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={() => setConfirming(false)} className={cx(btn.base, btn.light, btn.sm)}>
            No, regresar
          </button>
          <button onClick={del} disabled={pending} className={cx(btn.base, btn.danger, btn.sm)}>
            {pending ? "Borrando…" : "Sí, borrar todo"}
          </button>
        </div>
      )}
    </section>
  );
}
