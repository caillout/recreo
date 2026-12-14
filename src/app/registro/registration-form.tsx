"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { registerTutorAction } from "./actions";
import { CategoryToggles, LimitPicker } from "@/components/rules-editor";
import { btn, cx, pesos } from "@/components/ui";
import { CATEGORY_LABEL, SUGGESTED_BLOCKS, type Category } from "@/lib/rules";

type Kid = { firstName: string; grade: number; group: string; dailyLimit: number; blocked: Category[] };

const newKid = (jury: boolean): Kid =>
  jury
    ? { firstName: "Prueba", grade: 3, group: "A", dailyLimit: 0.05, blocked: [] }
    : { firstName: "", grade: 0, group: "A", dailyLimit: 40, blocked: [...SUGGESTED_BLOCKS] };

const STEPS = ["Tú", "Tus hijos", "Reglas y permiso"] as const;

export function RegistrationForm({ jury }: { jury: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [tutorName, setTutorName] = useState(jury ? "Jurado" : "");
  const [phone, setPhone] = useState("");
  const [kids, setKids] = useState<Kid[]>([newKid(jury)]);
  const [acceptRules, setAcceptRules] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const digits = phone.replace(/\D/g, "");
  const step0ok = tutorName.trim().length >= 3 && digits.length === 10;
  const step1ok = kids.every((k) => k.firstName.trim().length >= 2 && k.grade >= 1);

  function patchKid(i: number, p: Partial<Kid>) {
    setKids((ks) => ks.map((k, j) => (j === i ? { ...k, ...p } : k)));
  }

  function next() {
    setError(null);
    if (step === 0 && !step0ok) return setError(digits.length !== 10 ? "Tu celular debe tener 10 dígitos." : "Escribe cómo te reconoce la tiendita.");
    if (step === 1 && !step1ok) return setError("Falta el nombre o el grado de alguno de tus hijos.");
    setStep((s) => s + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      const r = await registerTutorAction({ tutorName, phone, children: kids, acceptRules, acceptPrivacy }, jury);
      if (r.ok) router.push(`/t/${r.token}?nuevo=1`);
      else setError(r.error);
    });
  }

  const names = kids.map((k) => k.firstName.trim()).filter(Boolean);
  const totalCap = kids.reduce((s, k) => s + (Number.isFinite(k.dailyLimit) ? k.dailyLimit : 0), 0);

  return (
    <div className="space-y-5">
      <div>
        {jury && (
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border-2 border-tinta bg-uva-claro px-3 py-1 text-sm font-bold">⭐ Modo jurado: todo con centavos reales</p>
        )}
        <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">
          {jury ? "Prueba Recreo como si fueras el tutor" : "Registra a tu hijo en la tiendita"}
        </h1>
        <p className="mt-2 text-lg text-tinta-2">
          {jury
            ? "Usa tu celular real: al cerrar el día te llegará un cobro CoDi de unos centavos a tu banco."
            : "Tú pones las reglas. En la tarde te llega un solo cobro CoDi con lo que comió."}
        </p>
      </div>

      {/* Pasos */}
      <ol className="flex gap-2" aria-label="Pasos">
        {STEPS.map((s, i) => (
          <li key={s} className="flex-1">
            <div className={cx("h-2.5 rounded-full border-2 border-tinta", i <= step ? "bg-mango" : "bg-white")} />
            <p className={cx("mt-1 text-xs font-bold", i === step ? "text-tinta" : "text-tinta-3")}>
              {i + 1}. {s}
            </p>
          </li>
        ))}
      </ol>

      <div className="estampa space-y-5 p-5 sm:p-6">
        {step === 0 && (
          <>
            <label className="block">
              <span className="font-bold">¿Cómo te reconoce la tiendita?</span>
              <input
                value={tutorName}
                onChange={(e) => setTutorName(e.target.value)}
                placeholder="Ej. Mamá de Sofía"
                maxLength={40}
                autoComplete="off"
                className="mt-1.5 w-full rounded-xl border-2 border-tinta bg-white px-4 py-3 text-lg focus:outline-none focus:ring-4 focus:ring-mango/50"
              />
            </label>
            <label className="block">
              <span className="font-bold">Tu celular</span>
              <span className="block text-sm text-tinta-2">Aquí te llega el cobro CoDi de cada día. Debe estar ligado a tu banco.</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="55 1234 5678"
                inputMode="tel"
                autoComplete="tel-national"
                className="mt-1.5 w-full rounded-xl border-2 border-tinta bg-white px-4 py-3 font-display text-2xl tracking-wider tabular focus:outline-none focus:ring-4 focus:ring-mango/50"
              />
              <span className={cx("mt-1 block text-sm font-semibold", digits.length === 10 ? "text-hoja" : "text-tinta-3")}>
                {digits.length === 10 ? "✓ 10 dígitos" : `${digits.length} de 10 dígitos`}
              </span>
            </label>
            <details className="rounded-xl border-2 border-dashed border-tinta-3 bg-papel px-4 py-3">
              <summary className="cursor-pointer font-bold">¿No sabes si tienes CoDi?</summary>
              <div className="mt-2 space-y-1.5 text-[0.95rem] text-tinta-2">
                <p>CoDi es el cobro digital del Banco de México y viene dentro de la app de casi todos los bancos.</p>
                <p>Búscalo en tu app como <b>CoDi</b> o <b>Cobrar y pagar con QR</b> y actívalo con tu celular; toma un par de minutos.</p>
                <p>¿No lo tienes? No pasa nada: cada cobro trae un <b>QR</b> que pagas desde cualquier banco con CoDi o guardándolo en tu galería.</p>
              </div>
            </details>
          </>
        )}

        {step === 1 && (
          <>
            {kids.map((k, i) => (
              <div key={i} className={cx("space-y-4", i > 0 && "border-t-2 border-dashed border-linea pt-5")}>
                <div className="flex items-center justify-between">
                  <p className="font-display text-xl font-semibold">{kids.length > 1 ? `Hijo ${i + 1}` : "Tu hijo o hija"}</p>
                  {kids.length > 1 && (
                    <button type="button" onClick={() => setKids((ks) => ks.filter((_, j) => j !== i))} className="font-bold text-sandia underline underline-offset-2">
                      Quitar
                    </button>
                  )}
                </div>
                <label className="block">
                  <span className="font-bold">Nombre de pila</span>
                  <span className="block text-sm text-tinta-2">Solo su nombre, sin apellidos. No pedimos fotos ni CURP.</span>
                  <input
                    value={k.firstName}
                    onChange={(e) => patchKid(i, { firstName: e.target.value })}
                    placeholder="Ej. Sofía"
                    maxLength={24}
                    autoComplete="off"
                    className="mt-1.5 w-full rounded-xl border-2 border-tinta bg-white px-4 py-3 text-lg focus:outline-none focus:ring-4 focus:ring-mango/50"
                  />
                </label>
                <fieldset>
                  <legend className="font-bold">Grado</legend>
                  <div className="mt-1.5 grid grid-cols-6 gap-2">
                    {[1, 2, 3, 4, 5, 6].map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => patchKid(i, { grade: g })}
                        aria-pressed={k.grade === g}
                        className={cx("tecla rounded-xl py-2.5 font-display text-xl font-semibold", k.grade === g ? "bg-tinta text-papel" : "bg-white")}
                      >
                        {g}°
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="font-bold">Grupo</legend>
                  <div className="mt-1.5 flex gap-2">
                    {["A", "B", "C", "D"].map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => patchKid(i, { group: g })}
                        aria-pressed={k.group === g}
                        className={cx("tecla size-12 rounded-xl font-display text-xl font-semibold", k.group === g ? "bg-tinta text-papel" : "bg-white")}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
            ))}
            {kids.length < 6 && (
              <button type="button" onClick={() => setKids((ks) => [...ks, newKid(jury)])} className={cx(btn.base, btn.light, btn.md, "w-full border-dashed")}>
                + Agregar a otro hijo
              </button>
            )}
            <p className="rounded-xl bg-papel px-3 py-2 text-sm text-tinta-2">
              Si tienes varios hijos en la escuela, te llega <b>un solo cobro al día</b> con lo de todos.
            </p>
          </>
        )}

        {step === 2 && (
          <>
            {kids.map((k, i) => (
              <div key={i} className={cx("space-y-5", i > 0 && "border-t-2 border-dashed border-linea pt-5")}>
                <p className="font-display text-2xl font-semibold">
                  Reglas de {k.firstName || `tu hijo ${i + 1}`} <span className="text-base font-normal text-tinta-2">({k.grade}° {k.group})</span>
                </p>
                <LimitPicker value={k.dailyLimit} onChange={(n) => patchKid(i, { dailyLimit: n })} jury={jury} name={k.firstName} />
                <CategoryToggles value={k.blocked} onChange={(b) => patchKid(i, { blocked: b })} name={k.firstName} />
              </div>
            ))}

            <div className="space-y-3 rounded-2xl border-2 border-tinta bg-papel p-4">
              <p className="font-display text-xl font-semibold">Así funciona tu cobro</p>
              <ul className="space-y-1.5 text-[0.95rem]">
                <li>
                  🔔 Cada tarde te llega <b>un solo cobro CoDi</b> a tu celular por lo que comió{names.length > 1 ? "n" : ""} {names.join(" y ") || "tu hijo"}. Tú lo
                  apruebas en la app de tu banco; tienes hasta el día siguiente a mediodía.
                </li>
                <li>🧾 Nunca será más de {pesos(Math.round(totalCap * 100))} al día: es el tope que tú pusiste.</li>
                <li>
                  🚫 No se le venderá con Recreo:{" "}
                  {[...new Set(kids.flatMap((k) => k.blocked))].map((c) => CATEGORY_LABEL[c].toLowerCase()).join(", ") || "nada bloqueado"}.
                </li>
                <li>⏸️ Si un cobro queda sin pagar, no podrá pedir con Recreo hasta que lo pagues (en efectivo sí puede comprar).</li>
                <li>💸 Sin intereses, sin comisiones, sin saldo guardado. Cambias las reglas cuando quieras.</li>
              </ul>
              <label className="flex items-start gap-3 font-semibold">
                <input type="checkbox" checked={acceptRules} onChange={(e) => setAcceptRules(e.target.checked)} className="mt-1 size-6 accent-hoja" />
                <span>Acepto las reglas y recibir un cobro CoDi al día en este celular.</span>
              </label>
              <label className="flex items-start gap-3 font-semibold">
                <input type="checkbox" checked={acceptPrivacy} onChange={(e) => setAcceptPrivacy(e.target.checked)} className="mt-1 size-6 accent-hoja" />
                <span>
                  Soy su madre, padre o tutor y acepto el{" "}
                  <Link href="/privacidad" target="_blank" className="underline underline-offset-2">
                    aviso de privacidad
                  </Link>
                  .
                </span>
              </label>
            </div>
          </>
        )}

        {error && (
          <p className="rounded-xl border-2 border-sandia bg-sandia-claro px-3 py-2 font-semibold" role="alert">
            {error}
          </p>
        )}

        <div className="flex gap-3">
          {step > 0 && (
            <button type="button" onClick={() => setStep((s) => s - 1)} className={cx(btn.base, btn.light, btn.lg)}>
              ←
            </button>
          )}
          {step < 2 ? (
            <button type="button" onClick={next} className={cx(btn.base, btn.primary, btn.lg, "flex-1")}>
              Siguiente
            </button>
          ) : (
            <button type="button" onClick={submit} disabled={pending || !acceptRules || !acceptPrivacy} className={cx(btn.base, btn.go, btn.lg, "flex-1")}>
              {pending ? "Guardando…" : "Listo, registrar"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
