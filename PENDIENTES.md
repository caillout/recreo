# Recreo: qué falta (14 dic 2026)

**Cierre: 15 dic 2026, 23:59 CDMX en https://pey.build** (Al Corriente también se entrega ese día).
Guía completa: `docs/guia/README-recreo.md` (solo local). Rúbrica: CoDi/API 30 % · impacto 25 % · técnica 15 % · diseño 15 % · originalidad 15 %.
El video (≤3 min) debe mostrar el cobro desde que se genera hasta que Recreo reacciona.

## ▶️ RETOMAR AQUÍ
App terminada y probada con dinero real en producción: https://recreo-six.vercel.app (repo privado `caillout/recreo`, push a `main` despliega).
14 dic: push y QR reales pagados, webhooks firmados de pey recibidos (la URL del webhook debe terminar en `/api/webhooks/pey`), pago doble detectado y marcado como devuelto.
Respaldo: si el webhook falla, las pantallas de pago, tutor y cierre le preguntan a pey cada 10 s.
Quién recibe: "Ramón Orraca Lascurain (cuenta de prueba de pey)" (en la base, `Store.beneficiaryName`). Aviso de privacidad completo (`recreo.contacto@gmail.com`).
Falta (usuario): grabar el video con `docs/entrega/guion-video.md` (cómo se produce, con voz de ElevenLabs: `docs/entrega/video/README.md`) → subir todo al portal de pey.build (descripción, instrucciones con la contraseña real en vez de `[CONTRASEÑA_TABLET]`, terceros, link del video) → opcional: invitar a `pey-review` al repo.
Antes de grabar: registrarse otra vez en `/registro?jurado=1` (el tutor de prueba de hoy ya está pagado y no puede pedir más hoy).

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
- [x] Prueba real (push y QR) con webhooks firmados.
- [ ] Video y portal.
