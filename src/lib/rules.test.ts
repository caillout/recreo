import { test } from "node:test";
import assert from "node:assert/strict";
import { checkOrder, childLight, type RuleContext } from "./rules";

const torta = { name: "Torta", category: "COMIDA" as const, priceCents: 2500, qty: 1 };
const agua = { name: "Agua", category: "BEBIDA" as const, priceCents: 1000, qty: 1 };
const refresco = { name: "Refresco", category: "REFRESCO" as const, priceCents: 1500, qty: 1 };

function ctx(over: Partial<RuleContext> = {}, child: Partial<RuleContext["child"]> = {}): RuleContext {
  return {
    child: { firstName: "Sofía", dailyLimitCents: 4000, blockedCategories: ["REFRESCO"], active: true, ...child },
    tutorConsented: true,
    spentTodayCents: 0,
    unpaidDays: [],
    ...over,
  };
}

test("pedido dentro del tope pasa y descuenta lo que queda", () => {
  const r = checkOrder(ctx(), [torta, agua]);
  assert.equal(r.ok, true);
  assert.equal(r.totalCents, 3500);
  assert.equal(r.remainingCents, 500);
});

test("pedido justo en el tope pasa", () => {
  const r = checkOrder(ctx({ spentTodayCents: 1500 }), [torta]);
  assert.equal(r.ok, true);
  assert.equal(r.remainingCents, 0);
});

test("pedido que pasa el tope no se registra", () => {
  const r = checkOrder(ctx({ spentTodayCents: 2000 }), [torta]);
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.reason, "OVER_LIMIT");
});

test("cantidad cuenta para el tope", () => {
  const r = checkOrder(ctx(), [{ ...agua, qty: 5 }]);
  assert.equal(!r.ok && r.reason, "OVER_LIMIT");
});

test("categoría bloqueada rechaza todo el pedido y dice qué", () => {
  const r = checkOrder(ctx(), [torta, refresco]);
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.reason, "BLOCKED_CATEGORY");
  assert.deepEqual(!r.ok && r.blockedItems, ["Refresco"]);
});

test("categoría bloqueada gana aunque además pase el tope", () => {
  const r = checkOrder(ctx({ spentTodayCents: 3900 }), [refresco]);
  assert.equal(!r.ok && r.reason, "BLOCKED_CATEGORY");
});

test("día anterior sin pagar bloquea aunque el pedido quepa", () => {
  const r = checkOrder(ctx({ unpaidDays: [{ dayKey: "2026-12-13", totalCents: 2500 }] }), [agua]);
  assert.equal(!r.ok && r.reason, "PREVIOUS_UNPAID");
  assert.match(!r.ok ? r.message : "", /\$25/);
});

test("sin consentimiento del tutor no se registra nada", () => {
  const r = checkOrder(ctx({ tutorConsented: false }), [agua]);
  assert.equal(!r.ok && r.reason, "NO_CONSENT");
});

test("niño inactivo no puede pedir", () => {
  const r = checkOrder(ctx({}, { active: false }), [agua]);
  assert.equal(!r.ok && r.reason, "INACTIVE");
});

test("pedido vacío se rechaza", () => {
  const r = checkOrder(ctx(), [{ ...agua, qty: 0 }]);
  assert.equal(!r.ok && r.reason, "EMPTY");
});

test("centavos: modo jurado con productos de $0.01", () => {
  const r = checkOrder(ctx({}, { dailyLimitCents: 3 }), [{ name: "Chicle demo", category: "COMIDA", priceCents: 1, qty: 3 }]);
  assert.equal(r.ok, true);
  assert.equal(r.totalCents, 3);
});

test("semáforo", () => {
  assert.equal(childLight(ctx()).light, "green");
  assert.equal(childLight(ctx({ spentTodayCents: 3200 })).light, "yellow");
  assert.equal(childLight(ctx({ spentTodayCents: 4000 })).light, "red");
  assert.equal(childLight(ctx({ spentTodayCents: 3500 }), 1000).light, "red"); // no alcanza ni lo más barato
  assert.equal(childLight(ctx({ unpaidDays: [{ dayKey: "x", totalCents: 1 }] })).label, "Pago pendiente");
  assert.equal(childLight(ctx({ tutorConsented: false })).light, "gray");
});
