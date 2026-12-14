// Registrar y deshacer pedidos en el mostrador. Solo servidor.
// Las reglas (src/lib/rules.ts) se revisan DENTRO de una transacción con el niño bloqueado
// (SELECT ... FOR UPDATE), así dos toques casi al mismo tiempo no pueden pasarse del tope.
import "server-only";
import { db } from "@/lib/db";
import { toCents, todayKey } from "@/lib/format";
import { checkOrder, type Category, type RejectReason, type RuleContext } from "@/lib/rules";

export const UNDO_WINDOW_MS = 10 * 60_000;

export type OrderInput = { productId: string; qty: number }[];

export type RegisterResult =
  | { ok: true; orderId: string; totalCents: number; remainingCents: number; childName: string }
  | { ok: false; reason: RejectReason | "DAY_CLOSED" | "NOT_FOUND"; message: string; blockedItems?: string[] };

/** Días anteriores con cobro enviado y sin pagar (de cualquiera de los hijos del tutor). */
export function unpaidDaysWhere(tutorId: string, today: string) {
  return { tutorId, dayKey: { lt: today }, status: "CHARGED" as const, total: { gt: 0 } };
}

export async function registerOrder(storeId: string, childId: string, input: OrderInput, now = new Date()): Promise<RegisterResult> {
  const today = todayKey(now);
  const qtyById = new Map<string, number>();
  for (const { productId, qty } of input) {
    if (!Number.isInteger(qty) || qty <= 0 || qty > 20) continue;
    qtyById.set(productId, (qtyById.get(productId) ?? 0) + qty);
  }

  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Child" WHERE id = ${childId} FOR UPDATE`;
    const child = await tx.child.findFirst({
      where: { id: childId, storeId },
      include: { tutor: true },
    });
    if (!child) return { ok: false, reason: "NOT_FOUND", message: "No encontramos a ese niño." } as const;

    const products = await tx.product.findMany({
      where: { storeId, active: true, id: { in: [...qtyById.keys()] } },
    });
    // Los productos de $0.01 solo existen para el tutor jurado.
    const usable = products.filter((p) => !p.juryOnly || child.tutor.isJury);

    const [spent, unpaid, summary] = await Promise.all([
      tx.order.aggregate({
        _sum: { total: true },
        where: { childId, cancelledAt: null, summary: { dayKey: today } },
      }),
      tx.dailySummary.findMany({ where: unpaidDaysWhere(child.tutorId, today), select: { dayKey: true, total: true } }),
      tx.dailySummary.findUnique({ where: { tutorId_dayKey: { tutorId: child.tutorId, dayKey: today } } }),
    ]);

    if (summary && summary.status !== "OPEN") {
      return { ok: false, reason: "DAY_CLOSED", message: "El día de este tutor ya se cerró y su cobro ya salió. Mañana puede volver a pedir." } as const;
    }

    const ctx: RuleContext = {
      child: {
        firstName: child.firstName,
        dailyLimitCents: toCents(child.dailyLimit),
        blockedCategories: child.blockedCategories as Category[],
        active: child.active,
      },
      tutorConsented: child.tutor.consentAt !== null,
      spentTodayCents: toCents(spent._sum.total ?? 0),
      unpaidDays: unpaid.map((d) => ({ dayKey: d.dayKey, totalCents: toCents(d.total) })),
    };
    const items = usable.map((p) => ({
      product: p,
      name: p.name,
      category: p.category as Category,
      priceCents: toCents(p.price),
      qty: qtyById.get(p.id) ?? 0,
    }));
    const check = checkOrder(ctx, items);
    if (!check.ok) {
      return { ok: false, reason: check.reason, message: check.message, blockedItems: check.blockedItems } as const;
    }

    const total = (check.totalCents / 100).toFixed(2);
    const day = await tx.dailySummary.upsert({
      where: { tutorId_dayKey: { tutorId: child.tutorId, dayKey: today } },
      create: { storeId, tutorId: child.tutorId, dayKey: today, total },
      update: { total: { increment: total } },
    });
    const order = await tx.order.create({
      data: {
        childId,
        summaryId: day.id,
        total,
        items: {
          create: items.map((i) => ({
            productId: i.product.id,
            name: i.product.name,
            emoji: i.product.emoji,
            category: i.product.category,
            unitPrice: i.product.price,
            qty: i.qty,
          })),
        },
      },
    });
    return { ok: true, orderId: order.id, totalCents: check.totalCents, remainingCents: check.remainingCents, childName: child.firstName } as const;
  });
}

export type UndoResult = { ok: true } | { ok: false; message: string };

/** Deshacer un pedido por error: solo en los primeros minutos y si el día sigue abierto. */
export async function undoOrder(storeId: string, orderId: string, now = new Date()): Promise<UndoResult> {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, child: { storeId } },
      include: { summary: true },
    });
    if (!order) return { ok: false, message: "No encontramos ese pedido." };
    if (order.cancelledAt) return { ok: true };
    if (order.summary.status !== "OPEN") return { ok: false, message: "El cobro de ese día ya salió; ya no se puede deshacer." };
    if (now.getTime() - order.createdAt.getTime() > UNDO_WINDOW_MS) {
      return { ok: false, message: "Solo se puede deshacer en los primeros 10 minutos." };
    }
    await tx.order.update({ where: { id: order.id }, data: { cancelledAt: now } });
    await tx.dailySummary.update({ where: { id: order.summaryId }, data: { total: { decrement: order.total } } });
    return { ok: true };
  });
}
