// Alta del tutor, sus reglas y su página privada. Solo servidor.
import "server-only";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { toCents, todayKey } from "@/lib/format";
import { CATEGORIES, type Category } from "@/lib/rules";
import { looksLikeAccessToken, newAccessToken } from "@/lib/token";

export const CONSENT_VERSION = "2026-12";

const category = z.enum(CATEGORIES as [Category, ...Category[]]);

/** Nombre de pila: letras, máximo dos palabras ("María José"). Sin apellidos. */
const firstName = z
  .string()
  .trim()
  .min(2, "Escribe su nombre de pila")
  .max(24, "Solo el nombre de pila, sin apellidos")
  .regex(/^[\p{L}]+(?: [\p{L}]+)?$/u, "Solo el nombre de pila (sin apellidos, números ni signos)");

export function childSchema(jury: boolean) {
  return z.object({
    firstName,
    grade: z.number().int().min(1).max(6),
    group: z.string().trim().toUpperCase().regex(/^[A-F]$/, "Grupo de la A a la F"),
    dailyLimit: z
      .number()
      .min(jury ? 0.01 : 5, jury ? "Mínimo $0.01" : "El tope mínimo es $5")
      .max(300, "El tope máximo es $300")
      .refine((n) => Number.isInteger(Math.round(n * 100)), "Máximo dos decimales"),
    blocked: z.array(category).max(CATEGORIES.length),
  });
}

export function registrationSchema(jury: boolean) {
  return z.object({
    tutorName: z.string().trim().min(3, "¿Cómo te reconoce la tiendita? Ej. Mamá de Sofía").max(40, "Máximo 40 letras"),
    phone: z
      .string()
      .transform((s) => s.replace(/\D/g, "").replace(/^52(?=\d{10}$)/, ""))
      .pipe(z.string().regex(/^\d{10}$/, "Tu celular debe tener 10 dígitos")),
    children: z.array(childSchema(jury)).min(1, "Agrega al menos a un niño").max(6),
    acceptRules: z.literal(true, "Necesitamos que aceptes las reglas de Recreo"),
    acceptPrivacy: z.literal(true, "Necesitamos que aceptes el aviso de privacidad"),
  });
}

export type RegistrationInput = z.input<ReturnType<typeof registrationSchema>>;

export type RegisterTutorResult =
  | { ok: true; token: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of error.issues) {
    const key = i.path.join(".") || "_";
    if (!out[key]) out[key] = i.message;
  }
  return out;
}

export async function registerTutor(storeId: string, input: unknown, jury: boolean): Promise<RegisterTutorResult> {
  const parsed = registrationSchema(jury).safeParse(input);
  if (!parsed.success) {
    const fe = fieldErrors(parsed.error);
    return { ok: false, error: Object.values(fe)[0] ?? "Revisa los datos", fieldErrors: fe };
  }
  const data = parsed.data;

  const existing = await db.tutor.findUnique({ where: { storeId_phone: { storeId, phone: data.phone } } });
  if (existing) {
    // El jurado puede repetir la prueba: se reemplaza su registro anterior si no debe nada.
    if (jury && existing.isJury) {
      const unpaid = await db.dailySummary.count({ where: { tutorId: existing.id, status: "CHARGED", total: { gt: 0 } } });
      if (unpaid > 0) return { ok: false, error: "Tienes un cobro de prueba sin pagar. Ábrelo desde tu link o tu banco antes de registrarte otra vez." };
      await db.tutor.delete({ where: { id: existing.id } });
    } else {
      return {
        ok: false,
        error: "Ese celular ya está registrado en esta tiendita. Pide a la tiendita tu link privado o usa el que guardaste.",
        fieldErrors: { phone: "Ya registrado" },
      };
    }
  }

  const token = newAccessToken();
  try {
    await db.tutor.create({
      data: {
        storeId,
        name: data.tutorName,
        phone: data.phone,
        accessToken: token,
        consentAt: new Date(),
        consentVersion: CONSENT_VERSION,
        isJury: jury,
        children: {
          create: data.children.map((c) => ({
            storeId,
            firstName: c.firstName,
            grade: c.grade,
            group: c.group,
            dailyLimit: c.dailyLimit.toFixed(2),
            blockedCategories: c.blocked,
          })),
        },
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, error: "Ese celular ya está registrado en esta tiendita." };
    }
    throw e;
  }
  return { ok: true, token };
}

export async function tutorByToken(token: string) {
  if (!looksLikeAccessToken(token)) return null;
  return db.tutor.findUnique({ where: { accessToken: token } });
}

export async function updateChildRules(token: string, childId: string, input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const tutor = await tutorByToken(token);
  if (!tutor) return { ok: false, error: "Link no válido." };
  const parsed = childSchema(tutor.isJury).pick({ dailyLimit: true, blocked: true }).safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Revisa los datos" };
  const r = await db.child.updateMany({
    where: { id: childId, tutorId: tutor.id },
    data: { dailyLimit: parsed.data.dailyLimit.toFixed(2), blockedCategories: parsed.data.blocked },
  });
  return r.count === 1 ? { ok: true } : { ok: false, error: "No encontramos a ese niño." };
}

/** Borrar todo: tutor, niños, pedidos e historial. No se puede si hay un cobro sin pagar. */
export async function deleteTutorData(token: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const tutor = await tutorByToken(token);
  if (!tutor) return { ok: false, error: "Link no válido." };
  const unpaid = await db.dailySummary.count({ where: { tutorId: tutor.id, status: { in: ["CHARGED", "OPEN"] }, total: { gt: 0 } } });
  if (unpaid > 0) {
    return { ok: false, error: "Primero hay que pagar o esperar el cobro de lo que ya se pidió. Después puedes borrar todo." };
  }
  await db.tutor.delete({ where: { id: tutor.id } });
  return { ok: true };
}

export type TutorDay = {
  id: string;
  dayKey: string;
  totalCents: number;
  status: "OPEN" | "CHARGED" | "PAID";
  method: "CODI" | "CASH" | null;
  paidAt: string | null;
  byChild: { childId: string; firstName: string; items: { name: string; emoji: string; qty: number; at: string }[]; totalCents: number }[];
  charge: { id: string; kind: "PUSH" | "QR"; status: string; createdAt: string; demo: boolean } | null;
};

/** Todo lo que ve el tutor en su link: niños, reglas, hoy e historial (15 días). */
export async function getTutorView(token: string, now = new Date()) {
  const tutor = await db.tutor.findUnique({
    where: { accessToken: token },
    include: {
      store: true,
      children: { where: { active: true }, orderBy: [{ grade: "asc" }, { firstName: "asc" }] },
      summaries: {
        orderBy: { dayKey: "desc" },
        take: 15,
        include: {
          orders: { where: { cancelledAt: null }, orderBy: { createdAt: "asc" }, include: { items: true, child: { select: { firstName: true } } } },
          charges: { orderBy: { createdAt: "desc" }, take: 1 },
        },
      },
    },
  });
  if (!tutor) return null;
  const today = todayKey(now);

  const days: TutorDay[] = tutor.summaries.map((s) => {
    const byChild = new Map<string, TutorDay["byChild"][number]>();
    for (const o of s.orders) {
      const row = byChild.get(o.childId) ?? { childId: o.childId, firstName: o.child.firstName, items: [], totalCents: 0 };
      row.totalCents += toCents(o.total);
      for (const i of o.items) row.items.push({ name: i.name, emoji: i.emoji, qty: i.qty, at: o.createdAt.toISOString() });
      byChild.set(o.childId, row);
    }
    const c = s.charges[0];
    return {
      id: s.id,
      dayKey: s.dayKey,
      totalCents: toCents(s.total),
      status: s.status,
      method: s.method,
      paidAt: s.paidAt?.toISOString() ?? null,
      byChild: [...byChild.values()],
      charge: c
        ? { id: c.id, kind: c.kind, status: c.status, createdAt: c.createdAt.toISOString(), demo: tutor.isDemo || /^demo/i.test(c.errorMessage ?? "") }
        : null,
    };
  });

  // Pagos dobles (pagó el push y también el QR): la tiendita le debe devolver ese dinero.
  const dupCharges = await db.charge.findMany({
    where: { duplicate: true, refundedAt: null, summary: { tutorId: tutor.id } },
    orderBy: { createdAt: "desc" },
    select: { id: true, amount: true, paidAt: true, summary: { select: { dayKey: true } } },
  });
  const duplicates = dupCharges.map((c) => ({ id: c.id, amountCents: toCents(c.amount), dayKey: c.summary.dayKey, paidAt: c.paidAt?.toISOString() ?? null }));

  const spentToday = new Map<string, number>();
  for (const d of days.filter((d) => d.dayKey === today)) for (const b of d.byChild) spentToday.set(b.childId, (spentToday.get(b.childId) ?? 0) + b.totalCents);

  return {
    tutor: { id: tutor.id, name: tutor.name, phone: tutor.phone, isJury: tutor.isJury, isDemo: tutor.isDemo, consentAt: tutor.consentAt?.toISOString() ?? null },
    store: { name: tutor.store.name, schoolName: tutor.store.schoolName, beneficiaryName: tutor.store.beneficiaryName },
    children: tutor.children.map((c) => ({
      id: c.id,
      firstName: c.firstName,
      grade: c.grade,
      group: c.group,
      dailyLimitCents: toCents(c.dailyLimit),
      blocked: c.blockedCategories as Category[],
      spentTodayCents: spentToday.get(c.id) ?? 0,
    })),
    today: days.find((d) => d.dayKey === today) ?? null,
    unpaid: days.filter((d) => d.dayKey < today && d.status === "CHARGED" && d.totalCents > 0),
    history: days.filter((d) => d.dayKey < today),
    todayKey: today,
    duplicates,
  };
}

export type TutorView = NonNullable<Awaited<ReturnType<typeof getTutorView>>>;

/** Cambia el link privado: el anterior deja de servir (por si se reenvió por error). */
export async function rotateTutorToken(token: string): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const tutor = await tutorByToken(token);
  if (!tutor) return { ok: false, error: "Link no válido." };
  const fresh = newAccessToken();
  await db.tutor.update({ where: { id: tutor.id }, data: { accessToken: fresh } });
  return { ok: true, token: fresh };
}
