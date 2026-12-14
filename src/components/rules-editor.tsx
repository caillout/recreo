"use client";

// Piezas para poner las reglas de un niño: tope diario y lo que no puede comprar.
// Se usan en el registro y en la página privada del tutor.
import { CATEGORY_LABEL, CATEGORIES, type Category } from "@/lib/rules";
import { cx, pesos } from "@/components/ui";

const EMOJI: Record<Category, string> = {
  COMIDA: "🥪",
  FRUTA: "🍉",
  BEBIDA: "💧",
  REFRESCO: "🧃",
  DULCE: "🍮",
  BOTANA: "🍿",
  PAPELERIA: "✏️",
};

export function LimitPicker({
  value,
  onChange,
  jury = false,
  name,
}: {
  value: number;
  onChange: (n: number) => void;
  jury?: boolean;
  name: string;
}) {
  const presets = jury ? [0.03, 0.05, 0.1] : [20, 30, 40, 50, 70];
  return (
    <fieldset>
      <legend className="font-bold">¿Cuánto puede gastar {name || "al día"} como máximo al día?</legend>
      <p className="text-sm text-tinta-2">La tiendita no puede registrar nada por encima de este tope.</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-pressed={value === p}
            className={cx("tecla rounded-xl px-3.5 py-2 font-display text-lg font-semibold tabular", value === p ? "bg-mango" : "bg-white")}
          >
            {pesos(Math.round(p * 100))}
          </button>
        ))}
        <label className="flex items-center gap-1 rounded-xl border-2 border-tinta bg-white px-3 py-1.5 focus-within:ring-4 focus-within:ring-mango/50">
          <span className="font-display text-lg">$</span>
          <input
            type="number"
            inputMode="decimal"
            min={jury ? 0.01 : 5}
            max={300}
            step={jury ? 0.01 : 1}
            value={Number.isFinite(value) ? value : ""}
            onChange={(e) => onChange(e.target.valueAsNumber)}
            className="w-20 bg-transparent font-display text-lg tabular focus:outline-none"
            aria-label="Otro tope en pesos"
          />
        </label>
      </div>
    </fieldset>
  );
}

export function CategoryToggles({ value, onChange, name }: { value: Category[]; onChange: (v: Category[]) => void; name: string }) {
  function toggle(c: Category) {
    onChange(value.includes(c) ? value.filter((x) => x !== c) : [...value, c]);
  }
  return (
    <fieldset>
      <legend className="font-bold">¿Qué NO puede comprar {name || "tu hijo"}?</legend>
      <p className="text-sm text-tinta-2">Toca para bloquear. La tiendita lo verá tachado.</p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {CATEGORIES.map((c) => {
          const on = value.includes(c);
          return (
            <button
              key={c}
              type="button"
              onClick={() => toggle(c)}
              aria-pressed={on}
              className={cx(
                "tecla flex items-center gap-2 rounded-xl px-3 py-2 text-left font-bold",
                on ? "border-dashed bg-sandia-claro" : "bg-white",
              )}
            >
              <span className={cx("text-2xl", on && "grayscale")} aria-hidden>
                {EMOJI[c]}
              </span>
              <span className={cx("leading-tight", on && "line-through decoration-sandia decoration-2")}>{CATEGORY_LABEL[c]}</span>
              {on && (
                <span className="ml-auto text-sandia" aria-hidden>
                  🚫
                </span>
              )}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
