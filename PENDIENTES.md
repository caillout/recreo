# Recreo: qué falta (13 dic 2026, noche)

**Cierre: 15 dic 2026, 23:59 CDMX en https://pey.build** (Al Corriente también se entrega ese día).
Guía completa: `docs/guia/README-recreo.md` (solo local). Rúbrica: CoDi/API 30 % · impacto 25 % · técnica 15 % · diseño 15 % · originalidad 15 %.
El video (≤3 min) debe mostrar el cobro desde que se genera hasta que Recreo reacciona.

## ▶️ RETOMAR AQUÍ
Base lista: Next 16 + Prisma (esquema en `prisma/schema.prisma`), cliente de Pey y reglas con pruebas (`npm test`).
Siguiente: base de datos local + seed, luego la tablet de la tiendita.

## Decisiones
- Un cobro al día **por tutor** (suma a los hermanos), no por niño.
- Vocabulario visible: "pedido", "resumen del día", "un cobro al día". Nunca "cuenta", "anotar", "fiado", "saldo", "monedero".
- Sin CLABE activa a tiempo: se cobra a la cuenta de prueba de Pey; en la demo decir "recibe [titular]".

## Hecho
- [x] Proyecto, dependencias, archivos útiles de Al Corriente (pey, session, format, url, proxy).
- [x] Esquema: Store, Tutor, Child, Product, Order, OrderItem, DailySummary, Charge, WebhookEvent.
- [x] Reglas (tope, categorías, pago pendiente, consentimiento) con pruebas.

## Falta (Claude)
1. Base local, migración inicial y seed de demo.
2. Tablet de la tiendita: lista por grado + buscador → niño → productos → "Registrar pedido" con semáforo.
3. Cierre del día: push por tutor, QR de respaldo `/pagar/<id>`, webhook, respaldo con `GET /transaction`, cron.
4. Tutor: registro, reglas, consentimiento, link privado "qué comió hoy", historial y estado del cobro, borrar datos.
5. Modo jurado ($0.01), marca, `/privacidad`, Open Graph, 404.
6. Textos de entrega en `docs/entrega/`.

## Falta (usuario)
- [ ] pey.build: tienda y proyecto "Recreo", API key propia (`recreo-produccion`).
- [ ] Registrar CLABE (alias "Recreo", titular con nombre legal exacto). Tarda hasta 5 días hábiles.
- [ ] Repo en GitHub, proyecto en Vercel + Prisma Postgres, webhook de Pey, variables de entorno.
- [ ] Prueba real de $0.01, video, portal.
