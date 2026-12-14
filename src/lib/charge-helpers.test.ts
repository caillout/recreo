import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONCEPT_MAX,
  chargeConcept,
  chargeExpirationSeconds,
  peyPaidAt,
  chargeExpiresAt,
  chargeNumRef,
  DEMO_MESSAGE,
  isDemoCharge,
  normalizePhone,
  shortDayLabel,
} from "./charge-helpers";

// ---------- Concepto ----------

test("concepto con hermanos: 'Recreo 13 dic: Sofía y Diego'", () => {
  assert.equal(chargeConcept(["Sofía", "Diego"], "2026-12-13"), "Recreo 13 dic: Sofía y Diego");
});

test("concepto con un niño y sin repetir nombres", () => {
  assert.equal(chargeConcept(["Mateo", "Mateo"], "2026-01-05"), "Recreo 5 ene: Mateo");
});

test("concepto con tres niños que caben", () => {
  assert.equal(chargeConcept(["Ana", "Luis", "Eva"], "2026-12-13"), "Recreo 13 dic: Ana, Luis y Eva");
});

test("concepto que no cabe resume con 'y N más' y nunca pasa de 40", () => {
  const c = chargeConcept(["Valentina", "Maximiliano", "Guadalupe", "Leonardo"], "2026-12-13");
  assert.ok(c.length <= CONCEPT_MAX, c);
  assert.equal(c, "Recreo 13 dic: Valentina y 3 más");
});

test("concepto con 'Nombre, Nombre y N más' cuando caben dos", () => {
  const c = chargeConcept(["Sofía", "Diego", "Valentina", "Maximiliano"], "2026-12-13");
  assert.equal(c, "Recreo 13 dic: Sofía, Diego y 2 más");
  assert.ok(c.length <= CONCEPT_MAX);
});

test("nombre larguísimo se recorta", () => {
  const c = chargeConcept(["Maximiliano Alejandro Fernando de Jesús"], "2026-12-13");
  assert.ok(c.length <= CONCEPT_MAX, c);
  assert.ok(c.startsWith("Recreo 13 dic: Maximiliano"), c);
});

test("nombre larguísimo con hermanos conserva 'y N más'", () => {
  const c = chargeConcept(["Maximiliano Alejandro Fernando de Jesús", "Ana"], "2026-12-13");
  assert.ok(c.length <= CONCEPT_MAX, c);
  assert.ok(c.endsWith(" y 1 más"), c);
});

test("concepto sin nombres y sin emojis", () => {
  assert.equal(chargeConcept([], "2026-12-13"), "Recreo 13 dic: resumen del día");
  assert.equal(chargeConcept(["⭐ Sofía 🍭"], "2026-12-13"), "Recreo 13 dic: Sofía");
});

test("muchos casos aleatorios: siempre <= 40", () => {
  const pool = ["Sofía", "Diego", "Ximena", "Emiliano", "Regina", "Santiago", "María José", "Juan Pablo"];
  for (let i = 0; i < 200; i++) {
    const n = 1 + (i % pool.length);
    const names = pool.slice(0, n).map((s, j) => (i % 3 === 0 ? s.repeat(1 + (j % 3)) : s));
    const c = chargeConcept(names, `2026-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`);
    assert.ok(c.length <= CONCEPT_MAX, c);
  }
});

test("etiqueta corta del día", () => {
  assert.equal(shortDayLabel("2026-12-13"), "13 dic");
  assert.equal(shortDayLabel("2027-09-01"), "1 sep");
});

// ---------- Referencia numérica ----------

test("numRef = último dígito del año + día del año + consecutivo", () => {
  assert.equal(chargeNumRef("2026-12-13", 3), "6347003");
  assert.equal(chargeNumRef("2026-01-01", 1), "6001001");
  assert.equal(chargeNumRef("2028-12-31", 12), "8366012"); // año bisiesto
});

test("numRef siempre tiene 1 a 7 dígitos (consecutivo módulo 1000)", () => {
  for (const seq of [0, 1, 999, 1000, 1234, 99999]) {
    const r = chargeNumRef("2026-12-13", seq);
    assert.match(r, /^[0-9]{1,7}$/);
  }
  assert.equal(chargeNumRef("2026-12-13", 1000), "6347000");
  assert.equal(chargeNumRef("2026-12-13", 1234), "6347234");
});

// ---------- Vigencia ----------

test("cierre a las 15:30 CDMX vence mañana a las 12:00 CDMX (20.5 h)", () => {
  const now = new Date("2026-12-13T21:30:00Z"); // 15:30 CDMX
  assert.equal(chargeExpirationSeconds(now), 20.5 * 3600);
  assert.equal(chargeExpiresAt(now).toISOString(), "2026-12-14T18:00:00.000Z");
});

test("cobro mandado a las 23:00 CDMX vence al mediodía siguiente (13 h)", () => {
  const now = new Date("2026-12-14T05:00:00Z"); // 23:00 del 13 dic en CDMX
  assert.equal(chargeExpirationSeconds(now), 13 * 3600);
});

test("reenvío en la mañana (9:00 CDMX) vence mañana a mediodía (27 h)", () => {
  const now = new Date("2026-12-14T15:00:00Z");
  assert.equal(chargeExpirationSeconds(now), 27 * 3600);
});

test("vigencia acotada a 30 h y siempre >= 360 s (mínimo de Pey)", () => {
  const now = new Date("2026-12-14T06:30:00Z"); // 00:30 CDMX -> mediodía del día siguiente serían 35.5 h
  assert.equal(chargeExpirationSeconds(now), 30 * 3600);
  for (let h = 0; h < 48; h++) {
    const s = chargeExpirationSeconds(new Date(Date.UTC(2026, 11, 13, h, 17)));
    assert.ok(s >= 360 && s >= 6 * 3600 && s <= 30 * 3600, String(s));
  }
});

// ---------- Teléfono y demo ----------

test("teléfono a 10 dígitos", () => {
  assert.equal(normalizePhone("+52 1 55 1234 5678"), "5512345678");
  assert.equal(normalizePhone("52-55-1234-5678"), "5512345678");
  assert.equal(normalizePhone("55 1234 5678"), "5512345678");
});

test("isDemoCharge reconoce solo la marca de demostración", () => {
  assert.equal(isDemoCharge({ errorMessage: DEMO_MESSAGE }), true);
  assert.equal(isDemoCharge({ errorMessage: "Pey rechazó los datos del cobro." }), false);
  assert.equal(isDemoCharge({ errorMessage: null }), false);
  assert.equal(isDemoCharge({}), false);
});

test("peyPaidAt corrige la hora de pey que viene en CDMX como si fuera UTC", () => {
  // Datos reales de la primera prueba: cobro creado 16:54:03Z, pey dice datePaid = 10:57:16 "UTC".
  const created = new Date("2026-12-14T16:54:03Z");
  const now = new Date("2026-12-14T17:30:00Z");
  assert.equal(peyPaidAt(1797245836, created, now).toISOString(), "2026-12-14T16:57:16.000Z");
  // Si pey ya manda UTC correcto, se respeta.
  const ok = Date.parse("2026-12-14T16:57:16Z") / 1000;
  assert.equal(peyPaidAt(ok, created, now).toISOString(), "2026-12-14T16:57:16.000Z");
  // Sin hora o con una hora absurda: la hora en que nos enteramos.
  assert.equal(peyPaidAt(null, created, now), now);
  assert.equal(peyPaidAt(1, created, now), now);
});
