"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { registerOrder, undoOrder, type RegisterResult, type UndoResult } from "@/lib/orders";
import { getStore } from "@/lib/queries";
import { SESSION_COOKIE, gateEnabled, verifySessionToken } from "@/lib/session";

/** Cada acción vuelve a revisar la sesión: el proxy es solo un filtro optimista. */
async function requireStore() {
  if (gateEnabled()) {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!verifySessionToken(token)) redirect("/login?from=/tienda");
  }
  return getStore();
}

const orderSchema = z.object({
  childId: z.string().min(1).max(64),
  items: z.array(z.object({ productId: z.string().min(1).max(64), qty: z.number().int().min(1).max(20) })).max(40),
});

export async function registerOrderAction(input: { childId: string; items: { productId: string; qty: number }[] }): Promise<RegisterResult> {
  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "EMPTY", message: "El pedido no es válido." };
  const store = await requireStore();
  const result = await registerOrder(store.id, parsed.data.childId, parsed.data.items);
  refresh();
  return result;
}

export async function undoOrderAction(orderId: string): Promise<UndoResult> {
  if (typeof orderId !== "string" || orderId.length > 64) return { ok: false, message: "Pedido no válido." };
  const store = await requireStore();
  const result = await undoOrder(store.id, orderId);
  refresh();
  return result;
}
