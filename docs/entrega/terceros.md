# Declaración de componentes previos y de terceros

Todo el código de Recreo se escribió durante el Periodo de Construcción (14 nov – 15 dic 2026). Del proyecto hermano **Al Corriente** (mismo autor, mismo periodo) se reutilizó y adaptó solo la parte técnica de la integración con pey: el cliente del API, la verificación de webhooks, el candado de acceso y utilidades de fechas y dinero. La idea, las pantallas, los textos, la marca, la base de datos y el despliegue de Recreo son nuevos y propios.

Componentes de terceros (open source o servicios), usados según sus licencias:

| Componente | Uso | Licencia / tipo |
|---|---|---|
| Next.js 16, React 19 | Framework web | MIT |
| Tailwind CSS 4 | Estilos | MIT |
| Prisma 7 (+ `@prisma/adapter-pg`, `pg`) | ORM y conexión a Postgres | Apache-2.0 / MIT |
| Prisma Postgres | Base de datos | Servicio |
| Vercel | Hosting y cron | Servicio |
| `standardwebhooks` | Verificación de firma de webhooks de pey | MIT |
| `qrcode` | Dibujar el QR CoDi | MIT |
| `zod` | Validación de datos | MIT |
| `sharp` (solo para generar íconos) | Exportar la marca | Apache-2.0 |
| Fuentes Fredoka y Nunito (Google Fonts) | Tipografía | OFL |
| Emojis del sistema | Íconos de productos | Del sistema operativo |
| API de pey | Cobros CoDi (push, QR), webhooks y consulta de transacciones | Servicio del Hackatón |

Se usaron herramientas de IA para programar (no requieren declaración según la sección 9).
