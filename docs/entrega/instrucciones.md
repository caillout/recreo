# Instrucciones para probar Recreo (≤ 1000 palabras)

**Demo:** https://recreo-six.vercel.app
**Contraseña de la tablet de la tiendita (demo):** `[CONTRASEÑA_TABLET]`
**Repositorio:** https://github.com/caillout/recreo (acceso de lectura para `pey-review`)

No hace falta instalar nada: funciona en el navegador del celular y de la computadora.

## Prueba completa con dinero real (2 minutos, $0.01)
Lo ideal es usar la computadora para la tablet y tu celular para recibir el cobro.

1. Abre la demo y toca **"Soy jurado → Probar con $0.01"** (o entra a `/registro?jurado=1`).
2. Escribe tu **celular de 10 dígitos** (el que está ligado a tu banco). Tu niño de prueba ya viene lleno ("Prueba", 3° A) con un tope de $0.05. Acepta las reglas y el aviso de privacidad.
3. Llegas a tu **link privado de tutor**. En la tarjeta morada toca **"🛒 Abrir la tiendita con Prueba"**. Se abre la tablet (contraseña de arriba) con tu niño seleccionado y la **⭐ Prueba del jurado ($0.01)** ya en el carrito.
   - Antes de registrar, intenta agregar una **torta de $25**: Recreo dice **"No alcanza"** porque pasa el tope que pusiste.
   - Toca **"Registrar pedido · $0.01"**.
4. Regresa a la pestaña de tutor: el pedido ya aparece en **"Lo que comió hoy"**, con la hora.
5. Toca **"🔔 Mandarme el cobro ahora"**. Recreo cierra tu resumen del día y le pide a pey un **cobro CoDi push** a tu celular, con el concepto "Recreo [fecha]: Prueba".
6. Abre la app de tu banco → **CoDi → cobros pendientes** y acéptalo.
7. Sin tocar nada, tu página cambia a **"🎉 ¡Listo!"** y el resumen del día queda **"✓ Pagado con CoDi"**. Lo hace el **webhook firmado de pey** (si no llegara, Recreo consulta `GET /transaction`).
8. En **"Pagar"** (`/pagar/<id>`) abre la **🧾 Bitácora del cobro con pey**: cobro creado → enviado por pey → webhook recibido → pagado, con la hora de cada paso.

> **¿Tu banco no tiene CoDi activo o no ves la notificación?** En el paso 7 toca **"Pagar $0.01 con CoDi"** → **"Mostrar QR para pagar"**. Escanéalo con la app de tu banco (o guárdalo y súbelo desde tu galería). Casi todos los bancos activan CoDi en un par de minutos en la sección "CoDi" o "Cobrar y pagar con QR".

> **¿Quieres repetir la prueba?** Regístrate otra vez con el mismo celular en `/registro?jurado=1`: tu registro anterior se reemplaza (si ya pagaste).

## La tablet de la tiendita (`/tienda`)
Datos de demostración: 14 niños de 1° a 6°, con tutores ficticios.
- **Semáforo:** verde puede pedir, amarillo le queda poco, rojo no puede hoy (tope alcanzado o un día anterior sin pagar), gris falta el permiso del tutor.
- Toca a **Sofía (3° B)**: los **postres** y **jugos** salen tachados porque su tutor los bloqueó. Agrega productos y mira la barra del tope llenarse.
- Toca a **Emiliano (5° B)**: tiene un día anterior sin pagar, así que **no puede pedir con Recreo** (en efectivo sí).
- Toca a **Iker (6° B)**: su tutor aún no acepta las reglas.
- Después de registrar un pedido puedes **deshacerlo** durante 10 minutos.

## Cierre del día (`/tienda/cierre`)
- **"🔔 Cerrar el día"** manda **un solo cobro por tutor** con todo lo de sus hijos (Sofía y Diego son hermanos: un cobro). En producción también se cierra solo con un cron a las 3:30 pm.
- Cada fila cambia en vivo: por cobrar → esperando pago → **pagado**.
- Salidas manuales: **reenviar al celular** (máximo uno cada 10 min; si no, se reutiliza el vigente), **mostrar QR**, **pagó en efectivo**.
- **Pagos dobles** (por ejemplo, QR y push pagados) aparecen en rojo para devolverse por fuera.
- Los tutores de demostración (etiqueta **demo**) **nunca reciben cobros reales**: su cobro se crea sin llamar a pey y se puede "Simular pago". El tuyo de jurado sí es real.

## Lado del tutor
- **Registro** (`/registro`): 3 pasos pensados para el celular: tú, tus hijos (varios), reglas (tope y lo que no puede comprar) con un resumen claro de cómo funciona el cobro antes de aceptar.
- **Link privado** (`/t/<link>`): qué comió hoy y a qué hora, estado del cobro, aviso si falta pagar un día, cambiar reglas, historial, **generar un link nuevo** (el anterior deja de servir) y **borrar mis datos**.

## Por qué no es crédito ni captación
- Recreo **nunca guarda dinero**: cada cobro CoDi cae directo en la cuenta de la tiendita (en esta demo, la cuenta de prueba de pey; por eso la página de pago dice "Recibe: la cuenta pey del equipo" y tu banco muestra el nombre de su titular).
- Sin recargas ni saldo, sin intereses ni comisiones. Se cobra el mismo día lo que de verdad se consumió; el cobro se puede pagar hasta el mediodía siguiente.
- El tope del tutor es lo máximo que la tiendita puede dejar de cobrar, y si un día queda sin pagar el niño no puede pedir con Recreo hasta pagar.

## Privacidad
Solo guardamos nombre de pila, grado y grupo del niño; nada de fotos, apellidos ni CURP. Aviso de privacidad en `/privacidad`.
