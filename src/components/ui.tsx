// Piezas visuales de Recreo. Sin dependencias de servidor: se usan en server y client components.
import type { ReactNode } from "react";

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(" ");
}

/** "$25" o "$25.50" */
export function pesos(cents: number): string {
  const n = cents / 100;
  const s = Number.isInteger(n) ? n.toLocaleString("es-MX") : n.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `$${s}`;
}

/** La campana del recreo: el ícono de la marca. */
export function Bell({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden fill="none">
      <path
        d="M16 4.5c-5 0-8.5 3.8-8.5 9v4.8L5 22.5h22l-2.5-4.2v-4.8c0-5.2-3.5-9-8.5-9Z"
        fill="currentColor"
        stroke="var(--color-tinta)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M12.5 25.5a3.5 3.5 0 0 0 7 0" stroke="var(--color-tinta)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M16 4.5V2.8" stroke="var(--color-tinta)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M11 11.5c.4-1.6 1.6-2.9 3.2-3.4" stroke="white" strokeWidth="1.8" strokeLinecap="round" opacity=".8" />
    </svg>
  );
}

export function Logo({ size = "md", tone = "dark" }: { size?: "sm" | "md" | "lg"; tone?: "dark" | "light" }) {
  const text = { sm: "text-xl", md: "text-2xl", lg: "text-5xl" }[size];
  const icon = { sm: "size-7", md: "size-9", lg: "size-16" }[size];
  return (
    <span className={cx("inline-flex items-center gap-2 font-display font-bold tracking-tight", text, tone === "light" ? "text-white" : "text-tinta")}>
      <span className={cx("grid place-items-center rounded-full border-2 border-tinta bg-mango text-mango-claro shadow-estampa-sm", icon)}>
        <Bell className="size-[70%] -rotate-12 text-mango-claro" />
      </span>
      Recreo
    </span>
  );
}

export type Light = "green" | "yellow" | "red" | "gray";

const LIGHT_STYLE: Record<Light, { dot: string; chip: string }> = {
  green: { dot: "bg-hoja", chip: "bg-hoja-claro text-tinta" },
  yellow: { dot: "bg-mango", chip: "bg-mango-claro text-tinta" },
  red: { dot: "bg-sandia", chip: "bg-sandia-claro text-tinta" },
  gray: { dot: "bg-tinta-3", chip: "bg-papel-2 text-tinta-2" },
};

/** El semáforo: un punto de color con su texto (nunca solo color, por accesibilidad). */
export function LightChip({ light, label, className }: { light: Light; label: string; className?: string }) {
  const s = LIGHT_STYLE[light];
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full border-2 border-tinta px-2.5 py-0.5 text-sm font-bold", s.chip, className)}>
      <span className={cx("size-2.5 rounded-full border border-tinta", s.dot)} aria-hidden />
      {label}
    </span>
  );
}

/** Barra del tope del día: cuánto lleva y cuánto queda. */
export function LimitBar({ spentCents, limitCents, pendingCents = 0, className }: { spentCents: number; limitCents: number; pendingCents?: number; className?: string }) {
  const pct = (v: number) => `${Math.min(100, Math.max(0, (v / Math.max(1, limitCents)) * 100))}%`;
  const over = spentCents + pendingCents > limitCents;
  return (
    <div className={cx("relative h-4 overflow-hidden rounded-full border-2 border-tinta bg-white", className)} role="presentation">
      <div className="absolute inset-y-0 left-0 bg-tinta-2" style={{ width: pct(spentCents) }} />
      {pendingCents > 0 && (
        <div
          className={cx("absolute inset-y-0 transition-all", over ? "bg-sandia" : "bg-mango")}
          style={{ left: pct(spentCents), width: pct(pendingCents) }}
        />
      )}
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("estampa", className)}>{children}</div>;
}

export const btn = {
  base: "tecla inline-flex items-center justify-center gap-2 rounded-2xl font-display font-semibold select-none disabled:opacity-60",
  primary: "bg-mango text-tinta hover:bg-[#ffb83d]",
  go: "bg-hoja text-white hover:bg-[#35ad4b]",
  dark: "bg-tinta text-papel hover:bg-[#28493b]",
  light: "bg-white text-tinta hover:bg-papel",
  danger: "bg-sandia text-white hover:bg-[#ee5a5f]",
  lg: "px-6 py-4 text-xl",
  md: "px-4 py-2.5 text-lg",
  sm: "px-3 py-1.5 text-base",
};

export function gradeLabel(grade: number, group: string): string {
  return `${grade}° ${group}`;
}
