// Lecturas para las pantallas. Solo servidor.
import "server-only";
import { db } from "@/lib/db";
import { toCents, todayKey } from "@/lib/format";
import { childBlock, childLight, type Category, type Light, type RuleContext } from "@/lib/rules";

/** Una tiendita por despliegue: la primera que exista (la demo crea "demo-store"). */
export async function getStore() {
  const store = await db.store.findFirst({ orderBy: { createdAt: "asc" } });
  if (!store) throw new Error("No hay tiendita. Corre el seed: npm run db:seed");
  return store;
}

export type CounterProduct = {
  id: string;
  name: string;
  emoji: string;
  category: Category;
  priceCents: number;
  juryOnly: boolean;
};

export type CounterChild = {
  id: string;
  firstName: string;
  grade: number;
  group: string;
  tutorName: string;
  isJury: boolean;
  dailyLimitCents: number;
  spentTodayCents: number;
  remainingCents: number;
  blockedCategories: Category[];
  light: Light;
  label: string;
  blockMessage: string | null;
  today: { name: string; emoji: string; qty: number }[];
  lastOrder: { id: string; at: string; totalCents: number } | null;
};

/** Todo lo que necesita la tablet en una sola consulta. */
export async function getCounter(storeId: string, now = new Date()) {
  const today = todayKey(now);
  const [products, children] = await Promise.all([
    db.product.findMany({ where: { storeId, active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.child.findMany({
      where: { storeId, active: true },
      orderBy: [{ grade: "asc" }, { group: "asc" }, { firstName: "asc" }],
      include: {
        tutor: {
          include: {
            summaries: {
              where: { OR: [{ dayKey: today }, { dayKey: { lt: today }, status: "CHARGED", total: { gt: 0 } }] },
              select: { dayKey: true, total: true, status: true },
            },
          },
        },
        orders: {
          where: { cancelledAt: null, summary: { dayKey: today } },
          orderBy: { createdAt: "asc" },
          include: { items: true },
        },
      },
    }),
  ]);

  const counterProducts: CounterProduct[] = products.map((p) => ({
    id: p.id,
    name: p.name,
    emoji: p.emoji,
    category: p.category as Category,
    priceCents: toCents(p.price),
    juryOnly: p.juryOnly,
  }));
  const cheapest = Math.min(...counterProducts.filter((p) => !p.juryOnly).map((p) => p.priceCents));

  const rows: CounterChild[] = children.map((c) => {
    const spent = c.orders.reduce((s, o) => s + toCents(o.total), 0);
    const unpaid = c.tutor.summaries.filter((s) => s.dayKey < today);
    const ctx: RuleContext = {
      child: {
        firstName: c.firstName,
        dailyLimitCents: toCents(c.dailyLimit),
        blockedCategories: c.blockedCategories as Category[],
        active: c.active,
      },
      tutorConsented: c.tutor.consentAt !== null,
      spentTodayCents: spent,
      unpaidDays: unpaid.map((d) => ({ dayKey: d.dayKey, totalCents: toCents(d.total) })),
    };
    const todaySummary = c.tutor.summaries.find((s) => s.dayKey === today);
    const closed = todaySummary && todaySummary.status !== "OPEN";
    const { light, label } = closed ? { light: "gray" as const, label: "Día cerrado" } : childLight(ctx, c.tutor.isJury ? 1 : cheapest);
    const block = closed ? { message: "Su cobro de hoy ya salió. Mañana puede volver a pedir." } : childBlock(ctx);

    const tally = new Map<string, { name: string; emoji: string; qty: number }>();
    for (const o of c.orders)
      for (const i of o.items) {
        const t = tally.get(i.name) ?? { name: i.name, emoji: i.emoji, qty: 0 };
        t.qty += i.qty;
        tally.set(i.name, t);
      }
    const last = c.orders.at(-1);

    return {
      id: c.id,
      firstName: c.firstName,
      grade: c.grade,
      group: c.group,
      tutorName: c.tutor.name,
      isJury: c.tutor.isJury,
      dailyLimitCents: ctx.child.dailyLimitCents,
      spentTodayCents: spent,
      remainingCents: Math.max(0, ctx.child.dailyLimitCents - spent),
      blockedCategories: ctx.child.blockedCategories,
      light,
      label,
      blockMessage: block?.message ?? null,
      today: [...tally.values()],
      lastOrder: last ? { id: last.id, at: last.createdAt.toISOString(), totalCents: toCents(last.total) } : null,
    };
  });

  const totalTodayCents = rows.reduce((s, r) => s + r.spentTodayCents, 0);
  return { products: counterProducts, children: rows, totalTodayCents, ordersToday: children.reduce((s, c) => s + c.orders.length, 0) };
}
