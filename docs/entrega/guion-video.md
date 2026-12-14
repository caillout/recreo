# Guion del video de Recreo (máximo 3:00)

**Lo que exige la convocatoria:** que se vea un cobro CoDi desde que se genera hasta que Recreo reacciona. Aquí son el minuto 1:40 a 2:30. Si recortas, recorta lo demás, nunca eso.

**Idea en una frase:** el niño pide en la tiendita sin llevar dinero, y al tutor le llega **un solo cobro CoDi al día** con lo que comió. Sin prepago, sin saldo y sin efectivo.

---

## Antes de grabar (15 min)

1. **Tutor nuevo para el video.**
   - Abre `/registro?jurado=1` en tu celular y regístrate otra vez.
   - Celular: el tuyo, con CoDi. Niño: "Sofía", 3° A. Tope: **$0.05**. Acepta el permiso.
   - Esto reemplaza al tutor de prueba de hoy, que ya está pagado y ya no puede pedir.
2. **Reglas listas.** En tu página de tutor apaga **"Postres y pan dulce"** y guarda. Así en la tablet se ve un bloqueo.
3. **Compu con 3 pestañas**, en este orden:
   - **A:** `/tienda`, la tablet (con la contraseña de la tablet).
   - **B:** `/tienda/cierre`.
   - **C:** tu link de tutor (`/t/...`). Ábrelo también en el celular.
4. **Celular:** notificaciones activadas y la app del banco con sesión iniciada. No dejes nada privado a la vista.
5. **Grabar:** graba la pantalla de la compu (OBS o la barra de juegos de Windows, `Win + Alt + R`). Para el momento del pago, que **la compu y el celular salgan juntos en cuadro**, filmados con otro celular. Esa toma continua demuestra que no es simulado.
6. Haz una pasada de prueba sin grabar. Cada cobro real cuesta centavos.

---

## Guion

### 0:00 – 0:15 · Gancho: ¿por qué no prepago?
**En pantalla:** portada de Recreo.
**Voz:**
> "Hoy, para que tu hijo compre en la tiendita de la escuela, o le das efectivo o le recargas una tarjeta prepago. El efectivo se pierde y el prepago te obliga a dejar tu dinero guardado en una app. Recreo hace lo contrario: tu hijo pide, y tú pagas una vez al día con CoDi, desde tu banco."

### 0:15 – 0:35 · El tutor pone las reglas
**En pantalla:** pestaña C, tu página de tutor. Señala el tope diario y "Postres y pan dulce" apagado.
**Voz:**
> "El tutor se registra con su celular en un minuto: nombre de pila del niño, grado y grupo; nada más. Pone un tope diario y bloquea lo que no quiere, por ejemplo postres. Recreo pide su permiso explícito y nunca guarda fotos, apellidos ni CURP."

### 0:35 – 1:15 · En la tiendita (tablet)
**En pantalla:** pestaña A.
1. Escribe "Sofía" en **"¿Quién pide? Escribe su nombre"** y tócala: semáforo verde, **"Puede pedir"**.
2. Toca una **Gelatina**: sale **"No permitido por su tutor"**.
3. Toca una **Torta de jamón**: sale **"No alcanza"**, porque el tope es de centavos.
4. Toca **⭐ Prueba del jurado ($0.01)** y luego **"Registrar pedido"**: animación de éxito.

**Voz:**
> "En el recreo, la encargada busca a Sofía y la tablet le dice al instante qué puede llevar. La gelatina está bloqueada por su mamá. La torta no alcanza con su tope del día. Lo que sí puede, se registra con un toque. Nadie toca dinero en la fila."

### 1:15 – 1:40 · El tutor lo ve en vivo
**En pantalla:** pestaña C o el celular. El pedido aparece solo, sin recargar.
**Voz:**
> "Al momento, el tutor ve en su celular qué comió su hijo y a qué hora. No es un cobro: es el resumen del día, que se va sumando. Si tiene dos hijos en la escuela, todo cae en el mismo resumen."

### 1:40 – 2:30 · El cobro CoDi, de principio a fin (lo obligatorio)
**En pantalla:** pestaña B, **Cierre del día**. Aquí la toma con la compu y el celular juntos.
1. Busca tu fila (⭐ Jurado) y toca **"Cobrar ya"**. Normalmente Recreo cierra solo a las 3:30 p.m.
2. **Celular:** llega la notificación CoDi del banco. Si no aparece, abre el banco → **CoDi → cobros pendientes**. Muestra el concepto ("Recreo 14 dic Sofía") y el beneficiario.
3. **Paga.**
4. **Compu:** la fila pasa a pagado sola, sin tocar nada.
5. Abre la página de pago y baja a **"🧾 Bitácora del cobro con pey"**. Señala, línea por línea:
   - `POST /codi/pn`: pey lo envió a tu banco.
   - "Tu banco pagó el cobro CoDi: resumen del día pagado ✓".
   - "Webhook firmado de pey: pago al celular recibido".

**Voz:**
> "Al cerrar la tiendita, Recreo manda un solo cobro CoDi por tutor con todo el día, a través de la API de pey. Me llega al banco… lo apruebo… y Recreo se entera solo: pey nos avisa con un webhook firmado, y si ese aviso se perdiera, Recreo le pregunta a pey directamente. El dinero cae directo en la cuenta de la tiendita; Recreo nunca lo toca. En esta demo, esa cuenta es la de prueba de pey; por eso el banco muestra el nombre de su titular."

### 2:30 – 2:50 · Qué pasa si no paga
**En pantalla:** pestaña A. Busca a **Emiliano** (tiene un día sin pagar): sale en rojo, **"Hoy no puede pedir con Recreo"**.
**Voz:**
> "Si un día queda sin pagar, el niño no puede volver a pedir con Recreo hasta que su tutor pague; con efectivo sigue comprando normal. No hay crédito, no hay saldo, no hay deudas que crezcan: un cobro al día, que el tutor aprueba."

### 2:50 – 3:00 · Cierre
**En pantalla:** portada con el logo.
**Voz:**
> "Recreo: tu hijo compra sin llevar dinero, tú pagas una vez al día con CoDi. Pruébalo con tu propio celular y un cobro de un centavo."

---

## Si algo sale mal durante la grabación
- **No llega la notificación:** abre la app del banco → CoDi → cobros pendientes. Si tampoco está ahí, en la página de pago usa **"Paga con QR"** y sigue grabando: también cuenta como cobro CoDi real.
- **Pagaste dos veces (push y QR):** no pasa nada. La bitácora lo marca como segundo pago y la tiendita lo ve en "Pagos dobles por devolver". Hasta sirve para el video.
- **"Cobrar ya" no aparece:** revisa que el pedido de ese tutor se haya registrado hoy.

## Palabras a evitar en la voz
Cuenta (como pestaña), anotar, fiado, saldo, monedero, crédito, deuda (salvo para decir que **no** hay). Di: pedido, resumen del día, un cobro al día, el tutor aprueba.
