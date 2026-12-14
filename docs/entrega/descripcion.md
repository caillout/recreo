# Recreo: lo que tu hijo comió hoy, un solo cobro al día

**La tiendita escolar le cobra al celular del tutor, que no está en la escuela, por lo que el niño de verdad consumió: un solo cobro CoDi al día, sin recargas, sin saldo guardado y sin pulseras.**

## El problema
El niño llega sin dinero y la tiendita pierde la venta. Lo que existe es prepago: el tutor recarga por adelantado, el dinero queda guardado en una app y hace falta tarjeta o pulsera.

## Cómo funciona
1. **El tutor pone las reglas** desde su celular: nombre de pila y grado del niño, **tope diario** y lo que no puede comprar (postres, jugos, snacks).
2. **En el recreo**, la tiendita toca el nombre del niño y sus productos en una tablet. Recreo revisa las reglas **antes** de registrar: si pasa el tope, está bloqueado o un día anterior quedó sin pagar, no se registra y un semáforo lo muestra al instante.
3. **En la tarde** (botón "Cerrar el día" o automático) a cada tutor le llega **un solo cobro CoDi push**, aunque tenga varios hijos. En su link privado ve qué comió cada uno y a qué hora.
4. El tutor lo **aprueba en su banco** y el **webhook de pey** marca el pago: la tablet y la página del tutor cambian solas a "Pagado". Sin capturas.

## Uso del API de pey
- **`POST /codi/pn`**: cobro push al celular de un tercero ausente, lo que solo CoDi permite.
- **`POST /codi/qr`**: QR de respaldo para quien no ve la notificación o no tiene CoDi activo.
- **Webhooks** firmados (Standard Webhooks) e idempotentes.
- **`GET /transaction/{id}`**: conciliación si un webhook no llega.
- Concepto legible ("Recreo 13 dic: Sofía y Diego"), detección de pagos dobles y una **bitácora** con la hora de cada paso.

## Recreo nunca guarda tu dinero
Cada cobro cae **directo en la cuenta de la tiendita** (su CLABE registrada en pey). No hay recargas, saldo ni anticipos: se paga hoy lo de hoy, sin intereses ni comisiones. El tope del tutor es lo máximo que la tiendita puede dejar de cobrar; si un día queda sin pagar, el niño no pide con Recreo hasta que se pague (en efectivo sí compra). En la demo cae en la cuenta de prueba de pey.

## Impacto
- **La tiendita** vende aunque el niño no traiga dinero, sin terminal ni cambio, y su banco confirma cada pago.
- **El tutor** sabe qué comió su hijo y pone sus reglas, encima de los lineamientos de alimentación saludable de la escuela.
- **Datos mínimos de menores**: nombre de pila, grado y grupo. Sin fotos, apellidos ni CURP. El tutor puede cambiar su link o borrar sus datos.

## Modo jurado
En `/registro?jurado=1` el jurado se registra con su celular; la tablet abre con su niño y un producto de **$0.01** en el carrito, y con un botón recibe el cobro CoDi real y ve cómo Recreo lo marca pagado solo.

