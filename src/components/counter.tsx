"use client";

// La tablet de la tiendita. Flujo de 3 toques: nombre del niño → productos → "Registrar pedido".
// El semáforo y los bloqueos se calculan en el servidor; aquí solo se adelantan para que la
// tiendita vea al instante qué cabe y qué no. El servidor vuelve a revisar todo al guardar.
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import type { CounterChild, CounterProduct } from "@/lib/queries";
import { CATEGORY_LABEL, type Category } from "@/lib/rules";
import { LightChip, LimitBar, Logo, btn, cx, gradeLabel, pesos } from "@/components/ui";
import { registerOrderAction, undoOrderAction } from "@/app/tienda/actions";

const UNDO_MS = 10 * 60_000;

type Props = {
  storeName: string;
  schoolName: string | null;
  nowIso: string;
  products: CounterProduct[];
  children: CounterChild[];
  totalTodayCents: number;
  ordersToday: number;
  /** /tienda?nino=<id>: abre con ese niño (modo jurado: con la prueba de $0.01 en el carrito). */
  initialChildId?: string | null;
};

type Flash =
  | { kind: "done"; name: string; totalCents: number; remainingCents: number }
  | { kind: "error"; message: string; blockedItems?: string[] }
  | null;

const dateFmt = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "long", day: "numeric", month: "long" });

function normalize(s: string) {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

export function Counter(props: Props) {
  const { products, children } = props;
  const [grade, setGrade] = useState<number | "all">("all");
  const [query, setQuery] = useState("");
  const initialChild = children.find((c) => c.id === props.initialChildId) ?? null;
  const juryProduct = products.find((p) => p.juryOnly);
  const [selectedId, setSelectedId] = useState<string | null>(initialChild?.id ?? null);
  const [cart, setCart] = useState<Record<string, number>>(
    initialChild?.isJury && juryProduct && !initialChild.blockMessage ? { [juryProduct.id]: 1 } : {},
  );
  const [flash, setFlash] = useState<Flash>(null);
  const [pending, startTransition] = useTransition();
  const [shakeKey, setShakeKey] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);

  const selected = children.find((c) => c.id === selectedId) ?? null;
  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const grades = useMemo(() => [...new Set(children.map((c) => c.grade))].sort((a, b) => a - b), [children]);
  const visible = useMemo(() => {
    const q = normalize(query);
    return children.filter((c) => (grade === "all" || c.grade === grade) && (!q || normalize(c.firstName).includes(q)));
  }, [children, grade, query]);

  const cartLines = Object.entries(cart)
    .map(([id, qty]) => ({ product: productById.get(id)!, qty }))
    .filter((l) => l.product && l.qty > 0);
  const cartCents = cartLines.reduce((s, l) => s + l.product.priceCents * l.qty, 0);
  const left = selected ? selected.remainingCents - cartCents : 0;

  // El mensaje de "listo" se va solo y deja la tablet lista para el siguiente niño.
  useEffect(() => {
    if (flash?.kind !== "done") return;
    const t = setTimeout(() => setFlash(null), 2200);
    return () => clearTimeout(t);
  }, [flash]);

  function pick(id: string) {
    setSelectedId(id);
    setCart({});
    setFlash(null);
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function close() {
    setSelectedId(null);
    setCart({});
  }

  function add(p: CounterProduct) {
    setFlash(null);
    setCart((c) => ({ ...c, [p.id]: (c[p.id] ?? 0) + 1 }));
  }

  function remove(id: string) {
    setCart((c) => {
      const n = (c[id] ?? 0) - 1;
      const next = { ...c };
      if (n <= 0) delete next[id];
      else next[id] = n;
      return next;
    });
  }

  function submit() {
    if (!selected || cartLines.length === 0) return;
    const child = selected;
    startTransition(async () => {
      const r = await registerOrderAction({ childId: child.id, items: cartLines.map((l) => ({ productId: l.product.id, qty: l.qty })) });
      if (r.ok) {
        setFlash({ kind: "done", name: r.childName, totalCents: r.totalCents, remainingCents: r.remainingCents });
        setCart({});
        setSelectedId(null);
        setQuery("");
      } else {
        setFlash({ kind: "error", message: r.message, blockedItems: r.blockedItems });
        setShakeKey((k) => k + 1);
      }
    });
  }

  function undo(orderId: string) {
    startTransition(async () => {
      const r = await undoOrderAction(orderId);
      if (!r.ok) {
        setFlash({ kind: "error", message: r.message });
        setShakeKey((k) => k + 1);
      }
    });
  }

  return (
    <div className="flex min-h-dvh flex-col">
      {/* ───── Barra superior ───── */}
      <header className="sticky top-0 z-20 border-b-2 border-tinta bg-tinta text-papel">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <Link href="/" className="rounded-xl bg-papel px-2 py-1">
            <Logo size="sm" />
          </Link>
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold leading-tight">{props.storeName}</p>
            <p className="truncate text-sm text-papel/70 first-letter:uppercase">
              {dateFmt.format(new Date(props.nowIso))}
              {props.schoolName ? ` · ${props.schoolName}` : ""}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="text-right leading-tight">
              <p className="font-display text-2xl font-bold tabular">{pesos(props.totalTodayCents)}</p>
              <p className="text-xs text-papel/70">
                {props.ordersToday} {props.ordersToday === 1 ? "pedido hoy" : "pedidos hoy"}
              </p>
            </div>
            <Link href="/tienda/cierre" className={cx(btn.base, btn.primary, btn.md)}>
              🔔 Cerrar el día
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1400px] flex-1 gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        {/* ───── Columna 1: ¿quién pide? ───── */}
        <section className={cx("space-y-4", selected && "hidden lg:block")} aria-label="Niños">
          <div className="estampa flex items-center gap-3 px-4 py-3">
            <span className="text-2xl" aria-hidden>
              🔎
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="¿Quién pide? Escribe su nombre"
              className="w-full bg-transparent font-display text-xl placeholder:text-tinta-3 focus:outline-none"
              aria-label="Buscar niño por nombre"
              autoComplete="off"
              enterKeyHint="search"
            />
            {query && (
              <button onClick={() => setQuery("")} className="rounded-full px-2 text-2xl text-tinta-3 hover:text-tinta" aria-label="Borrar búsqueda">
                ×
              </button>
            )}
          </div>

          <nav className="flex flex-wrap gap-2" aria-label="Filtrar por grado">
            {(["all", ...grades] as const).map((g) => (
              <button
                key={g}
                onClick={() => setGrade(g)}
                aria-pressed={grade === g}
                className={cx(btn.base, btn.sm, "min-w-14 rounded-full", grade === g ? "bg-tinta text-papel" : "bg-white text-tinta")}
              >
                {g === "all" ? "Todos" : `${g}°`}
              </button>
            ))}
          </nav>

          {visible.length === 0 ? (
            <div className="estampa p-8 text-center">
              <p className="font-display text-xl">No encontramos a “{query}”.</p>
              <p className="mt-1 text-tinta-2">Revisa el grado o que su tutor ya lo haya registrado en Recreo.</p>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 2xl:grid-cols-3">
              {visible.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => pick(c.id)}
                    aria-pressed={selectedId === c.id}
                    className={cx(
                      "tecla flex h-full w-full flex-col gap-2 rounded-2xl p-3 text-left",
                      selectedId === c.id ? "bg-mango-claro" : "bg-white hover:bg-papel",
                      (c.light === "red" || c.light === "gray") && selectedId !== c.id && "bg-papel-2",
                    )}
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-display text-xl font-semibold leading-none sm:text-[1.4rem]">{c.firstName}</span>
                      <span className="shrink-0 rounded-md bg-tinta px-1.5 py-0.5 text-xs font-bold text-papel">{gradeLabel(c.grade, c.group)}</span>
                    </span>
                    <LightChip light={c.light} label={c.label} className="self-start text-xs" />
                    <LimitBar spentCents={c.spentTodayCents} limitCents={c.dailyLimitCents} className="h-2.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ───── Columna 2: el pedido ───── */}
        <section ref={panelRef} className={cx("scroll-mt-24", !selected && "hidden lg:block")} aria-label="Pedido" aria-live="polite">
          {!selected ? (
            <EmptyPanel flash={flash} />
          ) : (
            <div className="estampa flex flex-col overflow-hidden lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7.5rem)]">
              {/* Encabezado del niño */}
              <div className="border-b-2 border-tinta bg-papel p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <button onClick={close} className={cx(btn.base, btn.light, "size-11 shrink-0 rounded-full text-2xl lg:hidden")} aria-label="Volver a la lista">
                    ←
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-4xl font-bold leading-none">{selected.firstName}</span>
                      <span className="rounded-md bg-tinta px-2 py-0.5 text-sm font-bold text-papel">{gradeLabel(selected.grade, selected.group)}</span>
                      {selected.isJury && <span className="rounded-md border-2 border-tinta bg-uva-claro px-2 text-sm font-bold">⭐ Jurado</span>}
                    </p>
                    <p className="mt-1 text-sm text-tinta-2">Reglas de {selected.tutorName}</p>
                  </div>
                  <button onClick={close} className="hidden rounded-full px-2 text-3xl leading-none text-tinta-3 hover:text-tinta lg:block" aria-label="Cerrar">
                    ×
                  </button>
                </div>

                <div className={cx("mt-4", selected.blockMessage && "hidden")}>
                  <div className="mb-1.5 flex items-baseline justify-between text-sm font-semibold">
                    <span>
                      Tope de hoy <span className="tabular">{pesos(selected.dailyLimitCents)}</span>
                    </span>
                    <span className={cx("tabular", left < 0 ? "text-sandia" : "text-tinta")}>
                      {left < 0 ? `Se pasa por ${pesos(-left)}` : `Le quedan ${pesos(left)}`}
                    </span>
                  </div>
                  <LimitBar spentCents={selected.spentTodayCents} pendingCents={cartCents} limitCents={selected.dailyLimitCents} />
                </div>

                {selected.blockedCategories.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="No permitido por su tutor">
                    {selected.blockedCategories.map((cat) => (
                      <li key={cat} className="rounded-full border-2 border-dashed border-sandia bg-white px-2.5 py-0.5 text-sm font-bold text-sandia">
                        🚫 {CATEGORY_LABEL[cat]}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {selected.blockMessage ? (
                <BlockedPanel child={selected} />
              ) : (
                <>
                  <ProductGrid products={products} child={selected} cart={cart} leftCents={left} onAdd={add} />

                  {/* Carrito */}
                  <div key={shakeKey} className={cx("border-t-2 border-tinta bg-papel p-4", flash?.kind === "error" && "animate-shake")}>
                    {flash?.kind === "error" && (
                      <p className="mb-3 rounded-xl border-2 border-sandia bg-sandia-claro px-3 py-2 font-semibold" role="alert">
                        {flash.message}
                      </p>
                    )}
                    {cartLines.length > 0 && (
                      <ul className="mb-3 flex flex-wrap gap-2">
                        {cartLines.map((l) => (
                          <li key={l.product.id} className="flex items-center gap-1 rounded-full border-2 border-tinta bg-white py-0.5 pl-2 pr-0.5 font-semibold">
                            <span aria-hidden>{l.product.emoji}</span>
                            {l.qty > 1 && <span className="tabular">{l.qty}×</span>}
                            {l.product.name}
                            <button
                              onClick={() => remove(l.product.id)}
                              className="ml-1 grid size-7 place-items-center rounded-full bg-papel-2 text-lg leading-none hover:bg-sandia-claro"
                              aria-label={`Quitar uno de ${l.product.name}`}
                            >
                              −
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <button
                      onClick={submit}
                      disabled={pending || cartLines.length === 0 || left < 0}
                      className={cx(btn.base, btn.lg, "w-full", cartLines.length === 0 ? "bg-white text-tinta-3" : btn.go)}
                    >
                      {pending
                        ? "Guardando…"
                        : cartLines.length === 0
                          ? "Toca lo que va a llevar"
                          : `Registrar pedido · ${pesos(cartCents)}`}
                    </button>
                    <TodaySoFar child={selected} onUndo={undo} nowIso={props.nowIso} pending={pending} />
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      </div>

      {flash?.kind === "done" && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-4">
          <div className="estampa animate-pop flex items-center gap-4 bg-hoja-claro px-6 py-4 shadow-estampa-lg" role="status">
            <span className="text-5xl" aria-hidden>
              ✅
            </span>
            <div>
              <p className="font-display text-2xl font-bold">¡Listo, {flash.name}!</p>
              <p className="text-lg">
                Pedido de <b className="tabular">{pesos(flash.totalCents)}</b> · le quedan <b className="tabular">{pesos(flash.remainingCents)}</b> hoy
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ProductGrid({
  products,
  child,
  cart,
  leftCents,
  onAdd,
}: {
  products: CounterProduct[];
  child: CounterChild;
  cart: Record<string, number>;
  leftCents: number;
  onAdd: (p: CounterProduct) => void;
}) {
  const list = products.filter((p) => !p.juryOnly || child.isJury);
  // Lo permitido primero; lo bloqueado al final para no estorbar.
  const sorted = [...list].sort((a, b) => Number(child.blockedCategories.includes(a.category)) - Number(child.blockedCategories.includes(b.category)));
  return (
    <ul className="grid max-h-[52dvh] min-h-0 grid-cols-3 content-start gap-2.5 overflow-y-auto p-4 sm:grid-cols-4 lg:max-h-none lg:flex-1 xl:grid-cols-5">
      {sorted.map((p) => {
        const blocked = child.blockedCategories.includes(p.category as Category);
        const noFit = !blocked && p.priceCents > leftCents;
        const qty = cart[p.id] ?? 0;
        return (
          <li key={p.id}>
            <button
              onClick={() => onAdd(p)}
              disabled={blocked || noFit}
              aria-label={`${p.name}, ${pesos(p.priceCents)}${blocked ? ", no permitido" : noFit ? ", no alcanza" : ""}`}
              className={cx(
                "tecla relative flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-2xl p-2 text-center",
                blocked ? "border-dashed bg-papel-2 shadow-none" : qty > 0 ? "bg-mango-claro" : "bg-white hover:bg-papel",
                noFit && qty === 0 && "opacity-55",
              )}
            >
              {qty > 0 && (
                <span className="animate-pop absolute -right-2 -top-2 grid size-8 place-items-center rounded-full border-2 border-tinta bg-mango font-display text-lg font-bold">
                  {qty}
                </span>
              )}
              <span className={cx("text-4xl leading-none sm:text-5xl", blocked && "opacity-40 grayscale")} aria-hidden>
                {p.emoji}
              </span>
              <span className={cx("line-clamp-2 text-sm font-bold leading-tight", blocked && "text-tinta-3 line-through")}>{p.name}</span>
              {blocked ? (
                <span className="text-xs font-bold text-sandia">No permitido</span>
              ) : noFit && qty === 0 ? (
                <span className="rounded-md bg-sandia px-1.5 text-xs font-bold text-white">No alcanza · {pesos(p.priceCents)}</span>
              ) : (
                <span className="font-display text-lg font-semibold tabular leading-none">{pesos(p.priceCents)}</span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function TodaySoFar({ child, onUndo, nowIso, pending }: { child: CounterChild; onUndo: (id: string) => void; nowIso: string; pending: boolean }) {
  if (child.today.length === 0) return <p className="mt-3 text-center text-sm text-tinta-2">Es su primer pedido de hoy.</p>;
  const canUndo = child.lastOrder && new Date(nowIso).getTime() - new Date(child.lastOrder.at).getTime() < UNDO_MS;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className="font-bold">Hoy ya llevó:</span>
      {child.today.map((t) => (
        <span key={t.name}>
          {t.emoji} {t.qty > 1 ? `${t.qty}× ` : ""}
          {t.name}
        </span>
      ))}
      {canUndo && child.lastOrder && (
        <button onClick={() => onUndo(child.lastOrder!.id)} disabled={pending} className="ml-auto font-bold text-sandia underline decoration-2 underline-offset-2">
          Deshacer último ({pesos(child.lastOrder.totalCents)})
        </button>
      )}
    </div>
  );
}

function BlockedPanel({ child }: { child: CounterChild }) {
  const big =
    child.light === "red"
      ? { icon: "⏸️", title: "Hoy no puede pedir con Recreo", bg: "bg-sandia-claro" }
      : { icon: "✋", title: "Todavía no puede pedir con Recreo", bg: "bg-papel-2" };
  return (
    <div className={cx("p-6 text-center", big.bg)}>
      <p className="text-6xl" aria-hidden>
        {big.icon}
      </p>
      <p className="mt-2 font-display text-2xl font-bold">{big.title}</p>
      <p className="mx-auto mt-2 max-w-md text-lg">{child.blockMessage}</p>
      <p className="mx-auto mt-4 max-w-md rounded-xl border-2 border-dashed border-tinta bg-white px-4 py-3 text-sm text-tinta-2">
        Puede comprar pagando en efectivo como siempre. Recreo no registra nada por encima de lo que su tutor autorizó.
      </p>
    </div>
  );
}

function EmptyPanel({ flash }: { flash: Flash }) {
  return (
    <div className="estampa grid min-h-80 place-items-center bg-white/80 p-8 text-center lg:sticky lg:top-24">
      <div>
        <p className="text-6xl" aria-hidden>
          👆
        </p>
        <p className="mt-3 font-display text-3xl font-bold">Toca el nombre de quien pide</p>
        <p className="mx-auto mt-2 max-w-sm text-lg text-tinta-2">
          Verás su tope de hoy, lo que su tutor no permite y lo que ya llevó. Al final del día le llega <span className="marcatextos font-bold">un solo cobro</span> a su tutor.
        </p>
        {flash?.kind === "error" && <p className="mt-4 font-semibold text-sandia">{flash.message}</p>}
        <div className="mx-auto mt-6 flex max-w-md flex-wrap justify-center gap-x-4 gap-y-2 text-sm font-bold">
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-full border border-tinta bg-hoja" /> Puede pedir</span>
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-full border border-tinta bg-mango" /> Le queda poco</span>
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-full border border-tinta bg-sandia" /> No puede hoy</span>
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-full border border-tinta bg-tinta-3" /> Falta permiso del tutor</span>
        </div>
      </div>
    </div>
  );
}
