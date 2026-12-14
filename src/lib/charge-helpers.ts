// Reglas puras del cobro CoDi (sin base de datos ni Pey): concepto, referencia numérica,
// vigencia y marca de demostración. Sin "server-only" para poder probarlas con node:test
// y usarlas también en la UI (p. ej. isDemoCharge para mostrar "demostración").

/** Pey/CoDi: el concepto que ve el tutor en su banco tiene máximo 40 caracteres. */
export const CONCEPT_MAX = 40;

/** Pey exige al menos 360 s de vigencia en push y QR. */
export const PEY_MIN_EXPIRATION_S = 360;

/** Un push nuevo para el mismo resumen solo sale si el anterior tiene al menos esto (reenvío). */
export const PUSH_RESEND_AFTER_MS = 10 * 60_000;

/**
 * Vigencia del cobro: hasta las 12:00 (CDMX) del día siguiente a cuando se manda.
 * El cierre normal es ~15:30, así que el tutor tiene la tarde, la noche y la mañana
 * (incluido el recreo) para pagar: ~20.5 h. Acotado entre 6 h y 30 h para cierres a deshoras.
 * Si vence sin pagarse, el resumen sigue "cobrado sin pagar" y el tutor o la tiendita
 * pueden pedir otro cobro (push o QR) en cualquier momento.
 */
export const EXPIRES_AT_HOUR_MX = 12;
export const MIN_EXPIRATION_S = 6 * 3600;
export const MAX_EXPIRATION_S = 30 * 3600;

const MX_OFFSET_H = 6; // CDMX es UTC-6 todo el año desde 2022 (sin horario de verano).

/** Segundos de vigencia para un cobro creado en `now`. */
export function chargeExpirationSeconds(now: Date): number {
  const mx = new Date(now.getTime() - MX_OFFSET_H * 3600_000); // reloj de CDMX expresado en UTC
  const target = Date.UTC(mx.getUTCFullYear(), mx.getUTCMonth(), mx.getUTCDate() + 1, EXPIRES_AT_HOUR_MX + MX_OFFSET_H);
  const secs = Math.floor((target - now.getTime()) / 1000);
  return Math.max(PEY_MIN_EXPIRATION_S, Math.min(MAX_EXPIRATION_S, Math.max(MIN_EXPIRATION_S, secs)));
}

/** Instante en que vence un cobro creado en `now` (mismo cálculo que se manda a Pey). */
export function chargeExpiresAt(now: Date): Date {
  return new Date(now.getTime() + chargeExpirationSeconds(now) * 1000);
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** "2026-12-13" -> "13 dic" */
export function shortDayLabel(dayKey: string): string {
  const [, m, d] = dayKey.split("-").map(Number);
  if (!m || !d || m < 1 || m > 12) return dayKey;
  return `${d} ${MONTHS[m - 1]}`;
}

/** Deja letras (con acentos), números, espacios y puntuación básica: nada de emojis en el banco. */
export function sanitizeConceptText(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} .,:;()\-/#&+]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
}

/**
 * Concepto del cobro (máx. 40): "Recreo 13 dic: Sofía y Diego".
 * Si no caben todos los nombres: "Recreo 13 dic: Sofía, Diego y 2 más", luego
 * "Recreo 13 dic: Sofía y 3 más"; un nombre larguísimo se recorta. El detalle completo
 * (pedidos por niño) va en la metadata y en el link del tutor, no aquí.
 */
export function chargeConcept(names: string[], dayKey: string): string {
  const prefix = `Recreo ${shortDayLabel(dayKey)}`;
  const clean: string[] = [];
  for (const n of names) {
    const c = sanitizeConceptText(n);
    if (c && !clean.includes(c)) clean.push(c);
  }
  const fits = (s: string) => s.length <= CONCEPT_MAX;
  if (clean.length === 0) {
    const s = `${prefix}: resumen del día`;
    return fits(s) ? s : prefix.slice(0, CONCEPT_MAX);
  }

  const all = `${prefix}: ${joinNames(clean)}`;
  if (fits(all)) return all;
  for (let k = clean.length - 1; k >= 1; k--) {
    const s = `${prefix}: ${clean.slice(0, k).join(", ")} y ${clean.length - k} más`;
    if (fits(s)) return s;
  }
  // Ni un nombre completo cabe: se recorta el primero.
  const rest = clean.length > 1 ? ` y ${clean.length - 1} más` : "";
  const room = CONCEPT_MAX - prefix.length - 2 - rest.length;
  if (room >= 3) return `${prefix}: ${clean[0].slice(0, room).trim()}${rest}`;
  return prefix.slice(0, CONCEPT_MAX);
}

/**
 * Referencia numérica CoDi (1 a 7 dígitos): A DDD NNN
 *   A   = último dígito del año del resumen,
 *   DDD = día del año (001-366) del resumen,
 *   NNN = consecutivo del cobro dentro de ese día en la tiendita (módulo 1000).
 * Ej.: 13 dic 2026, tercer cobro del día -> "6347003". Sirve para que la tiendita ubique
 * el pago en su estado de cuenta; no se usa para conciliar (eso va por transactionId/metadata).
 */
export function chargeNumRef(dayKey: string, seq: number): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  const doy = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86_400_000) + 1;
  const n = ((Math.floor(seq) % 1000) + 1000) % 1000;
  return `${y % 10}${String(doy).padStart(3, "0")}${String(n).padStart(3, "0")}`;
}

/** Teléfono a 10 dígitos (quita espacios, guiones y lada +52 / 52 / 521). */
export function normalizePhone(phone: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 13 && digits.startsWith("521")) digits = digits.slice(3);
  if (digits.length === 12 && digits.startsWith("52")) digits = digits.slice(2);
  return digits;
}

/**
 * Cobros de tutores de demostración (Tutor.isDemo): NUNCA se mandan a Pey. Se guardan como
 * Charge PENDING sin ids de Pey y con este texto en errorMessage, para que la UI los muestre
 * como "demostración" y nadie los confunda con un cobro real.
 */
export const DEMO_PREFIX = "Demo:";
export const DEMO_MESSAGE = `${DEMO_PREFIX} cobro de demostración, no se manda a Pey.`;

export function isDemoCharge(charge: { errorMessage?: string | null }): boolean {
  return typeof charge.errorMessage === "string" && charge.errorMessage.startsWith(DEMO_PREFIX);
}

const CDMX_OFFSET_MS = 6 * 3600_000; // México no tiene horario de verano desde 2022: UTC-6 todo el año.
const PAID_AT_SLACK_MS = 10 * 60_000;

/**
 * Hora real del pago a partir del `datePaid` de pey (unix segundos). En producción pey manda la hora
 * de CDMX como si fuera UTC (queda 6 h antes de la creación del cobro); si pasa eso, se corrige.
 * Si la hora no cuadra con la vida del cobro, se usa la hora en que nos enteramos.
 */
export function peyPaidAt(datePaid: number | null | undefined, chargeCreatedAt: Date, now: Date = new Date()): Date {
  if (!datePaid) return now;
  const min = chargeCreatedAt.getTime() - PAID_AT_SLACK_MS;
  const max = now.getTime() + PAID_AT_SLACK_MS;
  for (const t of [datePaid * 1000, datePaid * 1000 + CDMX_OFFSET_MS]) {
    if (t >= min && t <= max) return new Date(Math.min(t, now.getTime()));
  }
  return now;
}
