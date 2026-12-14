// Datos de demo de Recreo. OJO: BORRA y vuelve a crear la tiendita demo (id fijo "demo-store")
// con todos sus tutores, niños, pedidos y cobros. No toca otras tiendas.
// Contra producción: DOTENV_CONFIG_PATH=.env.production.local npx tsx prisma/seed.ts (preguntar antes).
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Category } from "../src/generated/prisma/client";
import { dateKey, todayKey } from "../src/lib/format";
import { newAccessToken } from "../src/lib/token";
import { DEMO_MESSAGE } from "../src/lib/charge-helpers";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const STORE_ID = "demo-store";

// Catálogo de una tiendita escolar con los lineamientos de alimentación saludable (sin refrescos ni chatarra).
const PRODUCTS: { name: string; emoji: string; category: Category; price: number }[] = [
  { name: "Torta de jamón", emoji: "🥪", category: "COMIDA", price: 25 },
  { name: "Quesadilla", emoji: "🫓", category: "COMIDA", price: 18 },
  { name: "Sincronizada", emoji: "🧀", category: "COMIDA", price: 20 },
  { name: "Molletes", emoji: "🍞", category: "COMIDA", price: 15 },
  { name: "Fruta picada", emoji: "🍉", category: "FRUTA", price: 15 },
  { name: "Pepino con limón", emoji: "🥒", category: "FRUTA", price: 12 },
  { name: "Yogurt natural", emoji: "🥣", category: "FRUTA", price: 14 },
  { name: "Agua natural", emoji: "💧", category: "BEBIDA", price: 10 },
  { name: "Leche", emoji: "🥛", category: "BEBIDA", price: 14 },
  { name: "Agua de jamaica", emoji: "🌺", category: "REFRESCO", price: 12 },
  { name: "Jugo de naranja", emoji: "🧃", category: "REFRESCO", price: 15 },
  { name: "Gelatina", emoji: "🍮", category: "DULCE", price: 10 },
  { name: "Pan de elote", emoji: "🌽", category: "DULCE", price: 12 },
  { name: "Palomitas naturales", emoji: "🍿", category: "BOTANA", price: 10 },
  { name: "Galletas de avena", emoji: "🍪", category: "BOTANA", price: 8 },
  { name: "Lápiz", emoji: "✏️", category: "PAPELERIA", price: 6 },
  { name: "Cuaderno", emoji: "📓", category: "PAPELERIA", price: 25 },
];

// Tutores ficticios (isDemo): celulares inventados, sus cobros nunca salen a Pey.
type Kid = { firstName: string; grade: number; group: string; limit: number; blocked: Category[] };
const FAMILIES: { name: string; consent: boolean; yesterday: "paid" | "unpaid" | "none"; kids: Kid[] }[] = [
  {
    name: "Mamá de Sofía y Diego",
    consent: true,
    yesterday: "paid",
    kids: [
      { firstName: "Sofía", grade: 3, group: "B", limit: 40, blocked: ["REFRESCO", "DULCE"] },
      { firstName: "Diego", grade: 1, group: "A", limit: 30, blocked: ["REFRESCO", "DULCE", "BOTANA"] },
    ],
  },
  { name: "Papá de Valentina", consent: true, yesterday: "paid", kids: [{ firstName: "Valentina", grade: 5, group: "A", limit: 50, blocked: ["REFRESCO"] }] },
  { name: "Mamá de Mateo", consent: true, yesterday: "paid", kids: [{ firstName: "Mateo", grade: 2, group: "B", limit: 35, blocked: ["DULCE"] }] },
  { name: "Abuela de Regina", consent: true, yesterday: "none", kids: [{ firstName: "Regina", grade: 4, group: "A", limit: 40, blocked: [] }] },
  { name: "Papá de Santiago", consent: true, yesterday: "paid", kids: [{ firstName: "Santiago", grade: 6, group: "A", limit: 60, blocked: ["REFRESCO"] }] },
  {
    name: "Mamá de Camila y Leonardo",
    consent: true,
    yesterday: "paid",
    kids: [
      { firstName: "Camila", grade: 1, group: "B", limit: 30, blocked: ["REFRESCO", "DULCE"] },
      { firstName: "Leonardo", grade: 3, group: "A", limit: 40, blocked: ["REFRESCO"] },
    ],
  },
  { name: "Mamá de Ximena", consent: true, yesterday: "none", kids: [{ firstName: "Ximena", grade: 2, group: "A", limit: 30, blocked: ["REFRESCO", "DULCE"] }] },
  { name: "Papá de Emiliano", consent: true, yesterday: "unpaid", kids: [{ firstName: "Emiliano", grade: 5, group: "B", limit: 45, blocked: [] }] },
  { name: "Mamá de Renata", consent: true, yesterday: "paid", kids: [{ firstName: "Renata", grade: 4, group: "B", limit: 40, blocked: ["BOTANA"] }] },
  { name: "Tía de Iker", consent: false, yesterday: "none", kids: [{ firstName: "Iker", grade: 6, group: "B", limit: 50, blocked: [] }] },
  { name: "Papá de Paula", consent: true, yesterday: "paid", kids: [{ firstName: "Paula", grade: 3, group: "B", limit: 35, blocked: ["REFRESCO"] }] },
  { name: "Mamá de Daniel", consent: true, yesterday: "none", kids: [{ firstName: "Daniel", grade: 1, group: "A", limit: 25, blocked: ["REFRESCO", "DULCE"] }] },
];

// Lo que comieron ayer (para el historial) y lo que ya pidieron hoy temprano.
const YESTERDAY_ORDER = ["Torta de jamón", "Agua natural"];
const TODAY_ORDERS: Record<string, string[]> = {
  Santiago: ["Torta de jamón", "Leche"],
  Valentina: ["Quesadilla", "Fruta picada", "Agua natural"], // le queda poco
  Mateo: ["Molletes"],
};

async function main() {
  const now = new Date();
  const today = todayKey(now);
  const yesterday = dateKey(new Date(now.getTime() - 86_400_000));

  await db.store.deleteMany({ where: { id: STORE_ID } });
  const store = await db.store.create({
    data: { id: STORE_ID, name: "Tiendita escolar", schoolName: "Primaria Benito Juárez (demo)", beneficiaryName: "Ramón Orraca Lascurain (cuenta de prueba de pey)" },
  });

  const products = new Map<string, { id: string; name: string; emoji: string; category: Category; price: number }>();
  for (const [i, p] of PRODUCTS.entries()) {
    const row = await db.product.create({ data: { ...p, storeId: store.id, sortOrder: i } });
    products.set(p.name, { id: row.id, name: p.name, emoji: p.emoji, category: p.category, price: p.price });
  }
  await db.product.create({
    data: { storeId: store.id, name: "Prueba del jurado", emoji: "⭐", category: "COMIDA", price: 0.01, juryOnly: true, sortOrder: 99 },
  });

  let phone = 5500000001;
  for (const fam of FAMILIES) {
    const tutor = await db.tutor.create({
      data: {
        storeId: store.id,
        name: fam.name,
        phone: String(phone++),
        accessToken: newAccessToken(),
        consentAt: fam.consent ? new Date(now.getTime() - 20 * 86_400_000) : null,
        consentVersion: fam.consent ? "2026-12" : null,
        isDemo: true,
      },
    });

    const kids = [];
    for (const k of fam.kids) {
      kids.push(
        await db.child.create({
          data: {
            storeId: store.id,
            tutorId: tutor.id,
            firstName: k.firstName,
            grade: k.grade,
            group: k.group,
            dailyLimit: k.limit,
            blockedCategories: k.blocked,
          },
        }),
      );
    }

    if (fam.yesterday !== "none") {
      const at = new Date(now.getTime() - 86_400_000);
      const items = YESTERDAY_ORDER.map((n) => products.get(n)!);
      const perKid = items.reduce((s, p) => s + p.price, 0);
      const total = perKid * kids.length;
      const paid = fam.yesterday === "paid";
      const summary = await db.dailySummary.create({
        data: {
          storeId: store.id,
          tutorId: tutor.id,
          dayKey: yesterday,
          total,
          status: paid ? "PAID" : "CHARGED",
          closedAt: at,
          paidAt: paid ? at : null,
          method: paid ? "CODI" : null,
        },
      });
      for (const kid of kids) {
        await db.order.create({
          data: {
            childId: kid.id,
            summaryId: summary.id,
            total: perKid,
            createdAt: at,
            items: {
              create: items.map((p) => ({ productId: p.id, name: p.name, emoji: p.emoji, category: p.category, unitPrice: p.price })),
            },
          },
        });
      }
      await db.charge.create({
        data: {
          summaryId: summary.id,
          kind: "PUSH",
          amount: total,
          concept: "Recreo: resumen del día",
          numRef: "1",
          status: paid ? "PAID" : "EXPIRED",
          errorMessage: DEMO_MESSAGE,
          expiresAt: new Date(at.getTime() + 6 * 3600_000),
          paidAt: paid ? at : null,
          createdAt: at,
        },
      });
    }

    for (const kid of kids) {
      const names = TODAY_ORDERS[kid.firstName];
      if (!names) continue;
      const items = names.map((n) => products.get(n)!);
      const total = items.reduce((s, p) => s + p.price, 0);
      const summary = await db.dailySummary.upsert({
        where: { tutorId_dayKey: { tutorId: tutor.id, dayKey: today } },
        create: { storeId: store.id, tutorId: tutor.id, dayKey: today, total },
        update: { total: { increment: total } },
      });
      await db.order.create({
        data: {
          childId: kid.id,
          summaryId: summary.id,
          total,
          items: {
            create: items.map((p) => ({ productId: p.id, name: p.name, emoji: p.emoji, category: p.category, unitPrice: p.price })),
          },
        },
      });
    }
  }

  const counts = { tutors: await db.tutor.count({ where: { storeId: STORE_ID } }), children: await db.child.count({ where: { storeId: STORE_ID } }) };
  console.log(`Seed listo: ${counts.tutors} tutores, ${counts.children} niños, ${PRODUCTS.length} productos (hoy ${today}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
