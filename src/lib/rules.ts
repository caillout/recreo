// Reglas del tutor que la tiendita no se puede saltar. Funciones puras (sin base de datos)
// para probarlas solas; el servidor las aplica dentro de una transacción antes de guardar.
//
// Por qué Recreo no es crédito:
//  - Nada se registra por encima del tope diario que puso el tutor (pérdida máxima de la tiendita).
//  - Si el cobro de un día anterior no se pagó, el niño no puede registrar pedidos hasta pagar.
//  - Sin consentimiento del tutor no se registra nada.
//  - El cobro sale el mismo día, sin intereses ni plazos.

// El catálogo de la tiendita sigue los lineamientos de alimentación saludable de la SEP para
// escuelas (sin refrescos ni comida chatarra). Las categorías son las que una familia suele querer
// limitar además de eso. Los nombres internos del enum se quedan por compatibilidad con la base.
export const CATEGORY_LABEL = {
  COMIDA: "Comida",
  FRUTA: "Fruta y verdura",
  BEBIDA: "Agua y leche",
  REFRESCO: "Jugos y aguas de sabor",
  DULCE: "Postres y pan dulce",
  BOTANA: "Snacks",
  PAPELERIA: "Papelería",
} as const;

export type Category = keyof typeof CATEGORY_LABEL;
export const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];

/** Categorías que se sugiere bloquear al registrar a un niño (el tutor decide). */
export const SUGGESTED_BLOCKS: Category[] = ["DULCE"];

export interface RuleChild {
  firstName: string;
  dailyLimitCents: number;
  blockedCategories: Category[];
  active: boolean;
}

export interface RuleContext {
  child: RuleChild;
  tutorConsented: boolean;
  /** Lo que este niño ya pidió hoy (sin pedidos cancelados), en centavos. */
  spentTodayCents: number;
  /** Días anteriores del tutor con cobro sin pagar (incluye hermanos). */
  unpaidDays: { dayKey: string; totalCents: number }[];
}

export interface RuleItem {
  name: string;
  category: Category;
  priceCents: number;
  qty: number;
}

export type RejectReason =
  | "INACTIVE"
  | "NO_CONSENT"
  | "PREVIOUS_UNPAID"
  | "BLOCKED_CATEGORY"
  | "OVER_LIMIT"
  | "EMPTY";

export type OrderCheck =
  | { ok: true; totalCents: number; remainingCents: number }
  | { ok: false; reason: RejectReason; message: string; blockedItems?: string[]; totalCents: number; remainingCents: number };

function pesos(cents: number): string {
  const n = cents / 100;
  return Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`;
}

export function remainingToday(ctx: Pick<RuleContext, "child" | "spentTodayCents">): number {
  return Math.max(0, ctx.child.dailyLimitCents - ctx.spentTodayCents);
}

/** Bloqueos que no dependen de lo que se pide (para pintar el semáforo antes de tocar productos). */
export function childBlock(ctx: RuleContext): { reason: RejectReason; message: string } | null {
  const name = ctx.child.firstName;
  if (!ctx.child.active) return { reason: "INACTIVE", message: `${name} está dado de baja.` };
  if (!ctx.tutorConsented) {
    return { reason: "NO_CONSENT", message: `Su tutor aún no acepta las reglas de Recreo.` };
  }
  if (ctx.unpaidDays.length > 0) {
    const total = ctx.unpaidDays.reduce((s, d) => s + d.totalCents, 0);
    return {
      reason: "PREVIOUS_UNPAID",
      message: `Falta pagar ${pesos(total)} de ${ctx.unpaidDays.length === 1 ? "un día anterior" : `${ctx.unpaidDays.length} días anteriores`}. Hoy solo puede comprar en efectivo.`,
    };
  }
  return null;
}

export function isBlockedCategory(child: RuleChild, category: Category): boolean {
  return child.blockedCategories.includes(category);
}

/** Revisa un pedido completo. Si algo no cumple, no se registra nada. */
export function checkOrder(ctx: RuleContext, items: RuleItem[]): OrderCheck {
  const remaining = remainingToday(ctx);
  const lines = items.filter((i) => i.qty > 0);
  const totalCents = lines.reduce((s, i) => s + i.priceCents * i.qty, 0);
  const base = { totalCents, remainingCents: remaining };

  const block = childBlock(ctx);
  if (block) return { ok: false, ...block, ...base };

  if (lines.length === 0) return { ok: false, reason: "EMPTY", message: "El pedido está vacío.", ...base };

  const blocked = lines.filter((i) => isBlockedCategory(ctx.child, i.category));
  if (blocked.length > 0) {
    const names = [...new Set(blocked.map((i) => i.name))];
    return {
      ok: false,
      reason: "BLOCKED_CATEGORY",
      message: `Su tutor no permite: ${names.join(", ")}.`,
      blockedItems: names,
      ...base,
    };
  }

  if (totalCents > remaining) {
    return {
      ok: false,
      reason: "OVER_LIMIT",
      message:
        remaining === 0
          ? `${ctx.child.firstName} ya usó su tope de hoy (${pesos(ctx.child.dailyLimitCents)}).`
          : `No cabe: el pedido es de ${pesos(totalCents)} y le quedan ${pesos(remaining)} hoy.`,
      ...base,
    };
  }

  return { ok: true, totalCents, remainingCents: remaining - totalCents };
}

export type Light = "green" | "yellow" | "red" | "gray";

/** Semáforo de la lista de niños: verde = puede pedir, amarillo = le queda poco, rojo = bloqueado. */
export function childLight(ctx: RuleContext, cheapestCents = 0): { light: Light; label: string } {
  const block = childBlock(ctx);
  if (block) {
    if (block.reason === "PREVIOUS_UNPAID") return { light: "red", label: "Pago pendiente" };
    if (block.reason === "NO_CONSENT") return { light: "gray", label: "Sin permiso" };
    return { light: "gray", label: "Inactivo" };
  }
  const remaining = remainingToday(ctx);
  if (remaining <= 0 || remaining < cheapestCents) return { light: "red", label: "Tope alcanzado" };
  if (remaining <= ctx.child.dailyLimitCents * 0.25) return { light: "yellow", label: `Le quedan ${pesos(remaining)}` };
  return { light: "green", label: `Le quedan ${pesos(remaining)}` };
}
