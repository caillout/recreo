# Video de Recreo: cómo lo hacemos

**Qué es:** el video de demo para el portal pey.build. Máximo **3:00**. Fecha límite de entrega: **15 dic 2026, 23:59 (CDMX)**.

**El guion ya está escrito:** [`../guion-video.md`](../guion-video.md). Ahí vienen los tiempos, qué se ve en pantalla, el texto de la voz y la preparación antes de grabar. Este README explica **cómo se produce el video**: quién hace qué, con qué herramientas y en qué orden.

---

## La idea

| Quién | Qué hace |
|---|---|
| **Tú** | Grabas la pantalla de la compu siguiendo el guion, **sin hablar**. Grabas el celular cuando llega el cobro CoDi y lo pagas. |
| **Claude** | Genera la voz con **ElevenLabs** (MCP ElevenCreative) a partir del guion. Arma el video con **ffmpeg**: cortes, acercamientos, celular en una esquina, subtítulos y voz sincronizada. |

**Por qué así:**
- Claude no puede grabar video de la pantalla; su navegador solo saca capturas fijas.
- El pago CoDi tiene que ser **real y grabado por ti**. Es justo lo que el jurado tiene que ver: el **30 % de la calificación es CoDi/API**.

---

## 1. Conectar ElevenLabs (una sola vez)

1. En la app de Claude abre **Configuración → Conectores**, busca **ElevenCreative** y dale **Conectar**. Inicia sesión con tu cuenta de ElevenLabs y autoriza hasta que regrese a Claude.
   - La versión del directorio trae voz, voces, efectos y transcripción. Es suficiente.
   - Si quieres música de fondo, en vez de eso usa **Agregar conector personalizado**, con nombre `ElevenCreative` y URL `https://api.elevenlabs.io/v1/mcp-creative`.
   - No conectes las dos versiones a la vez.
2. Abre una **sesión nueva** de Claude Code en esta carpeta (o en el **+ → Conectores** de la caja de mensaje, prende ElevenCreative). Las herramientas solo aparecen en sesiones que arrancan con el conector ya conectado.
3. Pídele a Claude: *"revisa que te aparezcan las herramientas de ElevenCreative"*. Deben verse cosas como `creative_generate_speech` y `creative_list_voices`.

**Datos del servicio:**
- Cada generación gasta créditos de tu workspace.
- Planes Go, Starter y Creator: máximo 1,000 generaciones al día. Sobra.
- **Los enlaces del audio caducan en ~2 horas:** Claude debe descargar cada audio en cuanto se genera.
- No pedir que reintente una generación que sigue en curso, porque cobra otra vez.

---

## 2. Lo que grabas tú

Sigue **"Antes de grabar"** del guion: tutor nuevo con `/registro?jurado=1`, tope $0.05, "Postres y pan dulce" apagado y 3 pestañas.

**Tomas (graba cada una como archivo aparte, en silencio):**

| Archivo | Qué contiene | Sección del guion |
|---|---|---|
| `01-portada.mp4` | La portada de Recreo, scroll lento | 0:00 – 0:15 |
| `02-tutor-reglas.mp4` | Página del tutor: tope diario, "Postres y pan dulce" apagado | 0:15 – 0:35 |
| `03-tablet.mp4` | `/tienda`: buscar a Sofía, Gelatina bloqueada, Torta "No alcanza", ⭐ $0.01 y "Registrar pedido" | 0:35 – 1:15 |
| `04-tutor-en-vivo.mp4` | La página del tutor recibiendo el pedido sola | 1:15 – 1:40 |
| `05-cobro-compu.mp4` | `/tienda/cierre`: "Cobrar ya", la fila pasa a pagado, la página de pago y la bitácora | 1:40 – 2:30 |
| `06-cobro-celular.mp4` | **Grabación de pantalla del celular:** llega la notificación CoDi, concepto, beneficiario, pagar | 1:40 – 2:30 |
| `07-bloqueo.mp4` | Emiliano bloqueado por un día sin pagar | 2:30 – 2:50 |
| `08-cierre.mp4` | Portada o la frase final | 2:50 – 3:00 |
| `09-toma-continua.mp4` | *(opcional, muy recomendable)* Otro celular filmando compu y celular **juntos** durante el pago, sin cortes | 1:40 – 2:30 |

**Cómo grabar:**
- **Compu:** `Win + Alt + R` (barra de juegos) o OBS, a 1920×1080. Navegador en pantalla completa (`F11`), zoom al 110–125 % para que se lea.
- **Celular:** grabación de pantalla del propio celular (Android: ajustes rápidos → "Grabar pantalla"; iPhone: Centro de control → ⏺).
- **Sin prisa:** haz pausas de 2–3 s entre clics. Es más fácil cortar que estirar.
- **Que no salga nada privado:** contraseñas, saldo del banco, otras notificaciones, tu número completo. Activa "No molestar" salvo para la app del banco.
- **La contraseña de la tablet no va en el video.** Graba con la sesión ya iniciada.

**Dónde dejar los archivos:** en `C:\Users\Caillou\Videos\recreo-video\crudo\`, **fuera del repo**. Los videos pesan y no van en git. Luego dile a Claude: *"ya están las tomas en crudo, arma el video"*.

---

## 3. Lo que hace Claude (pasos)

1. **Revisar las tomas:** duración de cada una con `ffprobe`, y capturas sueltas para ver que se lee y que no hay datos privados.
2. **Elegir la voz:** buscar en el catálogo de ElevenLabs 2–3 voces en **español de México**, natural, cálida, no de locutor de radio. Generar una frase de muestra con cada una y que tú elijas.
3. **Generar la narración:** un audio por sección del guion (8 audios), con el texto exacto de los bloques **"Voz:"** de `guion-video.md`. Descargar cada uno de inmediato a `C:\Users\Caillou\Videos\recreo-video\voz\`. Ajustar la velocidad o recortar el texto si una sección no cabe en su tiempo.
   - Al servicio solo se manda el texto del guion: nada de contraseñas, llaves ni datos de tutores.
4. **Armar con ffmpeg** (en `C:/Users/Caillou/AppData/Local/Programs/Python/Python312/Scripts/`; es un build viejo, revisar qué filtros trae):
   - Cortar cada toma al largo de su audio. Acelerar las partes de espera, nunca el pago.
   - En 1:40–2:30, poner el celular (`06`) como **recuadro en una esquina** sobre la compu (`05`), o la toma continua (`09`) si existe.
   - Acercamientos (crop + scale) en lo importante: "No permitido por su tutor", "No alcanza", la fila que pasa a pagado y las líneas de la bitácora.
   - **Subtítulos** del texto de la voz (SRT quemado). Si el build no trae `subtitles`/`libass`, usar `drawtext` o entregar el `.srt` aparte para YouTube.
   - Mezclar la voz. Música de fondo solo si hay conector completo, muy baja.
   - Exportar a 1080p, H.264 + AAC, **≤ 3:00**.
5. **Revisar el resultado:** duración total, capturas de cada sección y que no aparezca ninguna palabra prohibida (abajo).
6. **Entregar:** `C:\Users\Caillou\Videos\recreo-video\recreo-demo.mp4`, más el `.srt`.

**Archivos de trabajo** (voz, cortes, intermedios): en `C:\Users\Caillou\Videos\recreo-video\trabajo\`. Nunca dentro del repo.

---

## 4. Reglas que no se rompen

- **El segmento del cobro CoDi (1:40–2:30) va completo:** generar el cobro, llegar al banco, pagar y que Recreo reaccione solo. Si hay que recortar, se recorta todo lo demás.
- **Total ≤ 3:00.**
- **Palabras prohibidas** en voz y subtítulos: *cuenta* (como pestaña), *anotar*, *fiado*, *saldo*, *monedero*, *crédito*, *deuda*.
- **Decir en su lugar:** *pedido*, *resumen del día*, *un cobro al día*, *el tutor aprueba*.
- **Recreo no presta dinero ni guarda dinero.** El tutor paga lo que su hijo ya pidió, una vez al día, desde su banco.
- **Beneficiario:** si en el banco sale "Ramón Orraca Lascurain", es el titular de la cuenta de prueba de pey. La página de pago lo dice; no hace falta taparlo.

---

## 5. Después del video

1. Subirlo a YouTube como **no listado** (o a Drive con "cualquiera con el enlace") y probar el link en una ventana de incógnito.
2. En pey.build, pegar el link en "demo".
3. Marcar el video como hecho en [`PENDIENTES.md`](../../../PENDIENTES.md).
