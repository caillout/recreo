# Recreo: qué falta (14 dic 2026)

**Cierre: 15 dic 2026, 23:59 CDMX en https://pey.build** (Al Corriente también se entrega ese día).
Guía completa: `docs/guia/README-recreo.md` (solo local). Rúbrica: CoDi/API 30 % · impacto 25 % · técnica 15 % · diseño 15 % · originalidad 15 %.
El video (≤3 min) debe mostrar el cobro desde que se genera hasta que Recreo reacciona.

## ▶️ RETOMAR AQUÍ
Código completo, revisado por el consejo (reporte en `docs/council/`, solo local) y con sus cambios aplicados.
Repo privado: https://github.com/caillout/recreo · Producción: https://recreo-six.vercel.app (push a `main` despliega).
Vercel con Prisma Postgres, variables y webhook de pey listos. Seed cargado en producción el 14 dic (la base estaba vacía).
14 dic: primera prueba real ($0.02 push) PAGADA en pey, pero el webhook nunca llegó (0 WebhookEvent). Se aplicó por conciliación.
Arreglos: conciliación al mirar pantalla (pago, tutor, cierre; cada 10 s), hora de pago validada (pey manda UTC correcto; el driver pg muestra timestamps sin zona como hora local, no confundir), aviso de pago doble al tutor, Preview ya no migra producción.
Ya desplegado. Siguiente: revisar en pey.build las entregas del webhook (URL y secreto) → otra prueba (push y QR) → video → portal.
Textos en `docs/entrega/`: al pegar las instrucciones en el portal, cambiar `[CONTRASEÑA_TABLET]` por la contraseña real (no va en el repo).

## Pantallas
- `/` portada con 3 entradas (tutor, tiendita, jurado).
- `/tienda` tablet (contraseña `ADMIN_PASSWORD` en producción) · `/tienda/cierre` cierre del día en vivo.
- `/registro` (y `/registro?jurado=1`) · `/t/<token>` link privado del tutor · `/pagar/<id>` pago con QR de respaldo.
- `/privacidad` (borrador con `[RELLENAR]`).
- API: `/api/webhooks/pey`, `/api/cron/cierre` (15:30 CDMX), `/api/cron/conciliar` (7:00 CDMX).

## Decisiones
- Un cobro al día **por tutor** (suma a los hermanos), no por niño.
- Vocabulario visible: "pedido", "resumen del día", "un cobro al día". Nunca "cuenta", "anotar", "fiado", "saldo", "monedero".
- Tutores del seed son `isDemo`: sus cobros nunca salen a Pey ("Simular pago (demo)" en el cierre).
- Jurado: se registra con su celular, pide en la tablet y toca "Mandarme el cobro ahora" (cierra solo su resumen).
- Sin CLABE activa a tiempo: se cobra a la cuenta de prueba de Pey; en la demo decir "recibe [titular]".
- `npm test` (30 pruebas puras) y `npm run test:db` (12 contra la base local con Pey simulado).

## Falta (usuario)
- [x] pey.build: tienda y API key (ya está en `.env` local; probada con una consulta sin cobro).
- [ ] Registrar CLABE (alias "Recreo", titular con nombre legal exacto). Tarda hasta 5 días hábiles.
- [x] Vercel: importar repo `recreo`, Storage → Prisma Postgres, variables (ver `.env.example`) y Redeploy.
- [x] Webhook en pey: `https://<dominio>/api/webhooks/pey`, copiar `whsec_...` a Vercel.
- [ ] Prueba real de $0.01 (modo jurado con tu celular), video, portal.
