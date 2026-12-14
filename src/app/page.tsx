// Portada pública: lo primero que ven mamás, papás y el jurado. Estática (sin datos).
import type { ReactNode } from "react";
import Link from "next/link";
import { Bell, LightChip, LimitBar, Logo, btn, cx } from "@/components/ui";

export default function Home() {
  return (
    <div className="overflow-x-clip">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 pt-5 sm:px-8 sm:pt-7">
        <Link href="/" aria-label="Recreo, inicio">
          <Logo />
        </Link>
        <nav className="flex items-center gap-2 text-sm font-bold">
          <a href="#como-funciona" className="hidden rounded-full px-3 py-1.5 hover:bg-papel-2 sm:inline">
            Cómo funciona
          </a>
          <Link href="/tienda" className={cx(btn.base, btn.light, btn.sm, "text-sm")}>
            Soy la tiendita
          </Link>
        </nav>
      </header>

      <main>
        <Hero />
        <HowItWorks />
        <MoneyFlow />
        <MinorsData />
        <Faq />
        <LastCall />
      </main>

      <Footer />
    </div>
  );
}

/* ───────── Hero ───────── */

function Hero() {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-10 pb-16 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:pt-16 lg:pb-24">
      <div>
        <p className="inline-flex -rotate-1 items-center gap-2 rounded-full border-2 border-tinta bg-white px-3 py-1 text-sm font-bold shadow-estampa-sm">
          <span className="size-2.5 rounded-full border border-tinta bg-hoja" aria-hidden />
          Para la tiendita de la escuela
        </p>
        <h1 className="mt-5 font-display text-[2.6rem] leading-[1.05] font-bold tracking-tight text-balance sm:text-6xl lg:text-[4.2rem]">
          Lo que tu hijo comió hoy, <span className="marcatextos box-decoration-clone px-1">un solo cobro al día.</span>
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-tinta-2 sm:text-xl">
          <strong className="text-tinta">Tu hijo compra en la tiendita sin llevar dinero. Tú pagas en la tarde con un solo cobro CoDi.</strong>{" "}
          La tiendita toca su nombre, Recreo revisa tus reglas y en tu link ves el detalle de lo que comió.
        </p>

        <div className="mt-8 grid gap-3 sm:max-w-xl">
          <Cta href="/registro" tone="bg-mango text-tinta hover:bg-[#ffb83d]" emoji="👩‍👧" who="Soy mamá, papá o tutor" action="Registrar a mi hijo" />
          <Cta href="/tienda" tone="bg-hoja text-white hover:bg-[#35ad4b]" emoji="🏪" who="Soy la tiendita" action="Abrir la tablet" />
          <Cta href="/registro?jurado=1" tone="bg-uva text-white hover:bg-[#8a6ce0]" emoji="⭐" who="Soy jurado" action="Probar con $0.01" />
        </div>
      </div>

      <div className="flex justify-center lg:justify-end">
        <PhoneMock />
      </div>
    </section>
  );
}

function Cta({ href, tone, emoji, who, action }: { href: string; tone: string; emoji: string; who: string; action: string }) {
  return (
    <Link href={href} className={cx("tecla group flex items-center gap-4 rounded-2xl px-4 py-3.5 sm:px-5", tone)}>
      <span className="grid size-12 shrink-0 place-items-center rounded-xl border-2 border-tinta bg-white text-2xl" aria-hidden>
        {emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold opacity-85">{who}</span>
        <span className="block font-display text-xl leading-tight font-semibold sm:text-2xl">{action}</span>
      </span>
      <span className="font-display text-2xl transition-transform group-hover:translate-x-1" aria-hidden>
        →
      </span>
    </Link>
  );
}

/** Celular de mentiritas con la notificación del cobro. Puro HTML/CSS. */
function PhoneMock() {
  return (
    <div
      className="relative w-[290px] rotate-2 sm:w-[320px]"
      role="img"
      aria-label="Celular del tutor con la solicitud de cobro CoDi de su banco: Recreo 13 dic, Sofía y Diego, 62 pesos. Aparte, en su link de Recreo, el detalle de lo que comió cada uno."
    >
      <div className="rounded-[2.75rem] border-[3px] border-tinta bg-tinta p-3 shadow-estampa-lg">
        <div className="relative overflow-hidden rounded-[2.1rem] bg-papel-2 px-4 pt-10 pb-7">
          <div className="absolute top-3 left-1/2 h-5 w-24 -translate-x-1/2 rounded-full bg-tinta" />
          <p className="text-center font-display text-6xl font-semibold tabular">17:05</p>
          <p className="text-center text-sm font-semibold text-tinta-2">viernes, a la salida</p>

          {/* Lo que manda el banco: solo concepto y monto */}
          <div className="mt-6 animate-rise rounded-2xl border-2 border-tinta bg-white p-3.5 shadow-estampa">
            <div className="flex items-center gap-2 text-xs font-bold text-tinta-2">
              <span className="grid size-6 place-items-center rounded-md border-2 border-tinta bg-cielo text-[10px] text-white">$</span>
              Tu banco · Cobro CoDi
              <span className="ml-auto font-semibold">ahora</span>
            </div>
            <p className="mt-2 font-bold leading-snug">Recreo 13 dic: Sofía y Diego</p>
            <div className="mt-1 flex items-end justify-between">
              <p className="font-display text-3xl font-bold tabular">$62</p>
              <span className="rounded-full border-2 border-tinta bg-hoja px-3 py-1 text-sm font-bold text-white">Aprobar</span>
            </div>
          </div>

          {/* Lo que ve en su link de Recreo */}
          <div className="mt-3 rounded-2xl border-2 border-dashed border-tinta-3 bg-white/70 p-3 text-sm">
            <p className="flex items-center gap-1.5 font-bold">
              <span className="grid size-5 place-items-center rounded-full border-2 border-tinta bg-mango">
                <Bell className="size-[75%] -rotate-12 text-mango-claro" />
              </span>
              En tu link de Recreo ves el detalle
            </p>
            <ul className="mt-1.5 space-y-1 text-tinta-2">
              <li className="flex justify-between"><span>Sofía · torta + agua</span><span className="tabular">$35</span></li>
              <li className="flex justify-between"><span>Diego · quesadilla + fruta</span><span className="tabular">$27</span></li>
            </ul>
          </div>

          <p className="mt-3 text-center text-xs leading-snug font-semibold text-tinta-2">
            Tú lo apruebas en la app de tu banco; Recreo se entera al instante.
          </p>
        </div>
      </div>
      <span className="absolute -top-4 -left-6 -rotate-12 rounded-xl border-2 border-tinta bg-sandia px-3 py-1 font-display text-lg font-semibold text-white shadow-estampa-sm">
        ¡Ring!
      </span>
    </div>
  );
}

/* ───────── Cómo funciona ───────── */

function HowItWorks() {
  return (
    <section id="como-funciona" className="scroll-mt-6 border-y-2 border-tinta bg-white/70">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
        <SectionTitle kicker="Cómo funciona" title="Tres pasos y ya." />

        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          <Step n={1} color="bg-mango" title="El tutor pone las reglas" text="Cuánto puede gastar al día y qué no puede comprar. Lo cambias cuando quieras desde tu celular.">
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-sm font-bold">
                  <span>Tope diario</span>
                  <span className="tabular">$40</span>
                </div>
                <LimitBar spentCents={1000} pendingCents={2500} limitCents={4000} className="mt-1" />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <LightChip light="red" label="Postres no" className="text-xs" />
                <LightChip light="red" label="Jugos no" className="text-xs" />
                <LightChip light="green" label="Fruta y verdura sí" className="text-xs" />
              </div>
            </div>
          </Step>

          <Step n={2} color="bg-hoja" title="En el recreo, la tiendita toca su nombre" text="Sin efectivo, sin pulseras ni aparatos. Toca el nombre, los productos y listo. Si algo no está permitido, la tablet lo avisa.">
            <div className="grid grid-cols-3 gap-1.5 text-center text-xs font-bold">
              {[
                { n: "Diego", dot: "bg-mango" },
                { n: "Sofía", dot: "bg-hoja" },
                { n: "Valeria", dot: "bg-tinta-3" },
              ].map(({ n, dot }) => (
                <span
                  key={n}
                  className={cx(
                    "rounded-lg border-2 border-tinta px-1 py-2",
                    n === "Sofía" ? "bg-mango-claro shadow-estampa-sm" : n === "Valeria" ? "bg-papel-2" : "bg-white",
                  )}
                >
                  <span className="flex items-center justify-center gap-1">
                    <span className={cx("size-2 rounded-full border border-tinta", dot)} aria-hidden />
                    {n}
                  </span>
                  <span className="block font-semibold text-tinta-3">3° A</span>
                </span>
              ))}
              <span className="col-span-3 mt-1 flex items-center justify-between rounded-lg border-2 border-tinta bg-hoja-claro px-2 py-1.5">
                <span>🥪 Torta + 💧 Agua</span>
                <span className="tabular">$35</span>
              </span>
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs font-semibold text-tinta-2" aria-label="Qué significa cada color">
              {[
                { dot: "bg-hoja", t: "Puede pedir" },
                { dot: "bg-mango", t: "Casi llega a su tope" },
                { dot: "bg-sandia", t: "Tope alcanzado o día sin pagar" },
                { dot: "bg-tinta-3", t: "Sin permiso del tutor" },
              ].map(({ dot, t }) => (
                <li key={t} className="flex items-start gap-1.5">
                  <span className={cx("mt-1 size-2 shrink-0 rounded-full border border-tinta", dot)} aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </Step>

          <Step n={3} color="bg-cielo" title="En la tarde, un solo cobro CoDi" text="Te llega al celular y tú lo apruebas en la app de tu banco. Si tienes dos o más hijos en la escuela, va todo junto. El detalle de lo que comió cada uno lo ves en tu link de Recreo.">
            <div className="rounded-xl border-2 border-tinta bg-white p-3 text-sm">
              <ul className="space-y-1 text-tinta-2">
                <li className="flex justify-between"><span>Sofía · torta + agua</span><span className="tabular">$35</span></li>
                <li className="flex justify-between"><span>Diego · quesadilla + fruta</span><span className="tabular">$27</span></li>
              </ul>
              <div className="mt-2 flex justify-between border-t-2 border-dashed border-linea pt-2 font-bold text-tinta">
                <span>Un solo cobro hoy</span>
                <span className="tabular">$62</span>
              </div>
            </div>
          </Step>
        </ol>

        <p className="mx-auto mt-10 max-w-2xl text-center text-lg text-tinta-2">
          Lo que solo CoDi permite: la tiendita le cobra al celular de alguien que <span className="marcatextos font-bold text-tinta">no está en la escuela</span>.
          Tú apruebas el pago desde el trabajo o la casa, y en cuanto lo haces, tu banco le avisa a Recreo. Nada de mandar capturas.
        </p>
      </div>
    </section>
  );
}

function Step({ n, color, title, text, children }: { n: number; color: string; title: string; text: string; children: ReactNode }) {
  return (
    <li className="estampa relative flex flex-col p-5 pt-8">
      <span
        className={cx(
          "absolute -top-5 left-5 grid size-11 place-items-center rounded-full border-2 border-tinta font-display text-xl font-bold shadow-estampa-sm",
          color,
          color === "bg-mango" ? "text-tinta" : "text-white",
        )}
        aria-hidden
      >
        {n}
      </span>
      <h3 className="font-display text-xl leading-snug font-semibold">
        <span className="sr-only">Paso {n}: </span>
        {title}
      </h3>
      <p className="mt-2 text-tinta-2">{text}</p>
      <div className="mt-auto pt-5">{children}</div>
    </li>
  );
}

function SectionTitle({ kicker, title, light = false }: { kicker: string; title: ReactNode; light?: boolean }) {
  return (
    <div className="text-center">
      <p className={cx("font-display text-base font-semibold tracking-wide uppercase", light ? "text-mango" : "text-tinta-2")}>{kicker}</p>
      <h2 className={cx("mt-1 font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl", light && "text-papel")}>{title}</h2>
    </div>
  );
}

/* ───────── El camino del dinero (en el pizarrón) ───────── */

const MONEY_FLOW: { title: string; text: string }[] = [
  {
    title: "Directo a la tiendita",
    text: "Cada tiendita cobra directo a su propio banco, con la CLABE que registró en pey. El dinero va de tu banco al de la tiendita: Recreo nunca lo tiene.",
  },
  {
    title: "Hoy pagas lo de hoy",
    text: "Solo lo que tu hijo de verdad consumió, y nunca más que el tope que tú pusiste. Sin intereses, sin comisiones, sin recargas ni dinero guardado.",
  },
  {
    title: "Si un día queda sin pagar, se pausa",
    text: "Tu hijo no puede pedir con Recreo hasta que se pague ese día. En efectivo sí puede seguir comprando, como siempre.",
  },
];

function MoneyFlow() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
      <div className="relative rounded-[2rem] border-[6px] border-[#8a5a2b] bg-tinta px-5 py-12 text-papel shadow-estampa-lg sm:px-10">
        <SectionTitle kicker="El camino de tu dinero" title="Recreo nunca guarda tu dinero." light />
        <p className="mx-auto mt-3 max-w-2xl text-center text-lg text-papel/80">
          No hay recargas anticipadas ni dinero esperando en una app. Pagas en la tarde lo que ya se comió, y llega directo a
          la tiendita.
        </p>

        <ul className="mt-10 grid gap-x-10 gap-y-7 md:grid-cols-3">
          {MONEY_FLOW.map((item, i) => (
            <li key={item.title} className="flex gap-3">
              <span
                className={cx(
                  "mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border-2 border-papel font-display font-bold",
                  ["text-mango", "text-hoja-claro", "text-cielo-claro"][i],
                )}
                aria-hidden
              >
                {i + 1}
              </span>
              <div>
                <h3 className="font-display text-xl font-semibold">{item.title}</h3>
                <p className="mt-1 text-papel/75">{item.text}</p>
              </div>
            </li>
          ))}
        </ul>

        {/* El borrador y el gis del pizarrón */}
        <span className="absolute -bottom-[6px] left-8 h-3 w-20 rounded-t-md border-2 border-b-0 border-tinta bg-papel-2" aria-hidden />
        <span className="absolute -bottom-[6px] left-32 h-2 w-10 rounded-t-sm bg-white" aria-hidden />
      </div>
    </section>
  );
}

/* ───────── Datos de los niños ───────── */

function MinorsData() {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8 lg:pb-20">
      <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="font-display text-base font-semibold tracking-wide text-tinta-2 uppercase">Datos de los niños</p>
          <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            De tu hijo guardamos <span className="marcatextos">lo mínimo.</span>
          </h2>
          <p className="mt-4 text-lg text-tinta-2">
            Para que la tiendita lo encuentre en la tablet basta con su nombre de pila y su grado. Nada más. Tú das el
            permiso al registrarlo y puedes borrar sus datos cuando quieras desde tu página privada.
          </p>
          <Link href="/privacidad" className="mt-5 inline-block font-bold underline decoration-mango decoration-4 underline-offset-4 hover:decoration-tinta">
            Leer el aviso de privacidad
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="estampa -rotate-1 p-5">
            <h3 className="font-display text-xl font-semibold">Lo que sí guardamos</h3>
            <ul className="mt-3 space-y-2">
              {["Nombre de pila", "Grado y grupo", "Lo que pidió y cuánto costó", "Si el cobro ya se pagó"].map((t) => (
                <li key={t} className="flex items-center gap-2 font-semibold">
                  <span className="grid size-5 place-items-center rounded-full border-2 border-tinta bg-hoja text-[10px] text-white" aria-hidden>✓</span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="estampa rotate-1 bg-sandia-claro p-5">
            <h3 className="font-display text-xl font-semibold">Lo que nunca pedimos</h3>
            <ul className="mt-3 space-y-2">
              {["Fotos", "Apellidos", "CURP", "Fecha de nacimiento"].map((t) => (
                <li key={t} className="flex items-center gap-2 font-semibold">
                  <span className="grid size-5 place-items-center rounded-full border-2 border-tinta bg-white text-[10px]" aria-hidden>✕</span>
                  <span className="line-through decoration-sandia decoration-2">{t}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────── Preguntas ───────── */

const FAQ: { q: string; a: ReactNode }[] = [
  {
    q: "¿Y si otro niño dice que es mi hijo?",
    a: (
      <>
        La tiendita lo busca por nombre y grado, y tu tope diario limita lo más que se puede pedir a su nombre. Además, en tu
        link ves cada pedido con su hora en el momento en que se hace; si algo no te cuadra, puedes bajar el tope o pausar los
        pedidos desde ahí mismo.
      </>
    ),
  },
  {
    q: "¿Qué es CoDi y qué pasa si no lo tengo activo?",
    a: (
      <>
        CoDi es el cobro digital del Banco de México y ya viene en la app de tu banco. Se activa en minutos desde la sección
        CoDi de tu app. Si no lo activas, también puedes pagar escaneando un código QR o guardándolo en tu galería para
        pagarlo desde tu banco.
      </>
    ),
  },
  {
    q: "¿Cuándo me llega el cobro y hasta cuándo lo pago?",
    a: (
      <>
        Te llega en la tarde, cuando cierra la tiendita. Puedes pagarlo hasta mañana a mediodía; si para entonces no se pagó,
        los pedidos con Recreo se pausan hasta que se pague.
      </>
    ),
  },
  {
    q: "¿Qué gana la tiendita?",
    a: (
      <>
        Vende aunque el niño no traiga dinero, sin terminal ni comisiones por tarjeta y sin andar dando cambio. Y el banco le
        confirma cada pago, así que no tiene que revisar capturas ni perseguir a nadie.
      </>
    ),
  },
  {
    q: "¿Qué pasa con la comida chatarra?",
    a: (
      <>
        El catálogo de la tiendita sigue los lineamientos de alimentación saludable de la SEP para escuelas. Además, cada
        familia decide qué no puede comprar su hijo, por ejemplo postres o jugos.
      </>
    ),
  },
];

function Faq() {
  return (
    <section className="mx-auto max-w-3xl px-5 pb-16 sm:px-8 lg:pb-20">
      <SectionTitle kicker="Preguntas" title="Lo que nos preguntan seguido." />
      <div className="mt-8 space-y-3">
        {FAQ.map(({ q, a }) => (
          <details key={q} className="estampa group p-0 open:shadow-estampa-lg">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-display text-lg font-semibold [&::-webkit-details-marker]:hidden">
              {q}
              <span
                className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-tinta bg-mango-claro text-xl leading-none transition-transform group-open:rotate-45"
                aria-hidden
              >
                +
              </span>
            </summary>
            <p className="px-5 pb-5 leading-relaxed text-tinta-2">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/* ───────── Cierre ───────── */

function LastCall() {
  return (
    <section className="border-t-2 border-tinta bg-mango-claro/60">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-5 py-14 text-center sm:px-8">
        <h2 className="font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">¿Listos para el recreo?</h2>
        <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <Link href="/registro" className={cx(btn.base, btn.primary, btn.lg)}>Registrar a mi hijo</Link>
          <Link href="/tienda" className={cx(btn.base, btn.go, btn.lg)}>Abrir la tablet</Link>
          <Link href="/registro?jurado=1" className={cx(btn.base, btn.lg, "bg-uva text-white hover:bg-[#8a6ce0]")}>Probar con $0.01</Link>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-tinta text-papel">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex items-center gap-3">
          <Logo size="sm" tone="light" />
          <span className="text-papel/70">Un solo cobro al día.</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="text-papel/80">Cobros con CoDi a través de pey</span>
          <Link href="/privacidad" className="font-bold underline decoration-mango decoration-2 underline-offset-4">
            Aviso de privacidad
          </Link>
        </div>
      </div>
    </footer>
  );
}
