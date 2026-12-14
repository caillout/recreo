// Aviso de privacidad integral (versión de la demo del Hackatón; revisar con alguien de legal antes de usarlo con familias reales).
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo, btn, cx } from "@/components/ui";

export const metadata: Metadata = {
  title: "Aviso de privacidad",
  description:
    "Qué datos guarda Recreo del tutor y de su hijo, para qué los usa, con quién los comparte y cómo borrarlos o ejercer tus derechos ARCO.",
};

const RESPONSABLE = "Recreo";
const DOMICILIO = "Querétaro, Qro., México";
const CORREO = "recreo.contacto@gmail.com";
const ACTUALIZADO = "14 de diciembre de 2026";
const VERSION = "2026-12";

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5" aria-labelledby={`s${n}`}>
      <h2 id={`s${n}`} className="flex items-baseline gap-2 font-display text-xl font-semibold tracking-tight">
        <span className="grid size-7 shrink-0 translate-y-0.5 place-items-center rounded-full border-2 border-tinta bg-mango-claro text-sm font-bold">
          {n}
        </span>
        {title}
      </h2>
      <div className="space-y-2.5 leading-relaxed text-tinta-2">{children}</div>
    </section>
  );
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 marker:text-mango">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

function B({ children }: { children: ReactNode }) {
  return <strong className="font-bold text-tinta">{children}</strong>;
}

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" aria-label="Recreo, inicio">
          <Logo />
        </Link>
        <Link href="/" className={cx(btn.base, btn.light, btn.sm)}>
          ← Inicio
        </Link>
      </div>

      <div className="estampa mt-6 space-y-8 p-6 sm:p-10">
        <div
          role="note"
          className="-rotate-1 rounded-xl border-2 border-dashed border-sandia bg-sandia-claro px-4 py-3 text-sm font-semibold text-tinta"
        >
          <span className="font-display text-base font-bold">Versión de demostración.</span> Recreo participa en el Hackatón
          México 2026. Antes de usarse con familias reales, este aviso lo revisará una persona con conocimientos legales.
        </div>

        <header className="space-y-3">
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Aviso de privacidad integral</h1>
          <p className="leading-relaxed text-tinta-2">
            Recreo es la app de la tiendita escolar: los niños piden en el mostrador sin llevar dinero, la tiendita registra el
            pedido y, al final del día, al tutor le llega un solo cobro por CoDi con el detalle de lo que comieron sus hijos. Aquí
            explicamos, en palabras sencillas, qué datos personales tratamos, para qué y cómo puedes decidir sobre ellos, conforme
            a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (publicada en el Diario Oficial de
            la Federación el 20 de marzo de 2025) y demás normas aplicables.
          </p>
          <p className="text-sm text-tinta-3">
            Versión {VERSION} · Última actualización: {ACTUALIZADO}
          </p>
        </header>

        <Section n={1} title="Quién es responsable de tus datos">
          <p>
            {RESPONSABLE}, con domicilio en {DOMICILIO}, es responsable del tratamiento de los datos personales que se registran
            en Recreo. Para cualquier duda sobre este aviso o sobre tus datos, escríbenos a <B>{CORREO}</B>.
          </p>
          <p>
            La tiendita de la escuela usa Recreo para registrar los pedidos y solo ve lo necesario para atender a los niños (su
            nombre de pila, grado y grupo, sus reglas y si pueden pedir hoy).
          </p>
        </Section>

        <Section n={2} title="Qué datos guardamos">
          <p>
            <B>Del tutor</B> (mamá, papá o quien tenga la patria potestad o la tutela):
          </p>
          <List
            items={[
              "Número de celular a 10 dígitos: ahí llega el cobro CoDi.",
              'Un nombre corto para que la tiendita te reconozca, por ejemplo "Mamá de Sofía".',
              "La fecha y la versión del aviso que aceptaste al registrarte.",
            ]}
          />
          <p>
            <B>De cada niña o niño</B>:
          </p>
          <List
            items={[
              "Nombre de pila.",
              "Grado y grupo.",
              "Las reglas que pone el tutor: tope diario y categorías que no puede comprar (por ejemplo refrescos o dulces).",
              "Sus pedidos: qué pidió, cuánto costó, el día y la hora.",
            ]}
          />
          <p>
            <B>De los cobros</B>: monto, estado (pendiente, pagado o vencido), folio o referencia de CoDi y la confirmación que
            envía el banco cuando el pago se hace.
          </p>
          <p>
            <B>Nunca pedimos</B> fotos, apellidos, CURP, fecha de nacimiento, datos de salud ni la ubicación de los niños. Tampoco
            guardamos contraseñas ni números de tarjeta del tutor: el pago se hace dentro de la app de su banco.
          </p>
          <p>
            Ninguno de estos datos es sensible en términos de la ley. Aun así, los datos de menores de edad los tratamos con
            cuidado especial y solo para lo que se explica aquí.
          </p>
        </Section>

        <Section n={3} title="Para qué los usamos">
          <p>Finalidades necesarias para el servicio (sin ellas Recreo no puede funcionar):</p>
          <List
            items={[
              "Que la tiendita encuentre al niño en la tablet y registre su pedido.",
              "Revisar, en cada pedido, las reglas que puso el tutor (tope diario y categorías bloqueadas).",
              "Armar el resumen del día y mandar un solo cobro CoDi al celular del tutor, con el detalle de lo que comió cada hijo.",
              "Saber si el cobro ya se pagó y, si un día quedó sin pagar, pausar los pedidos con Recreo hasta que se pague.",
              "Mostrarle al tutor, en su página privada, lo que comió su hijo, sus reglas y sus cobros.",
              "Atender dudas, aclaraciones y solicitudes de derechos ARCO.",
            ]}
          />
          <p>
            <B>No usamos los datos para publicidad, perfiles comerciales ni para venderlos.</B> Si algún día quisiéramos usarlos
            para algo distinto, te lo pediríamos antes y podrías decir que no sin perder el servicio.
          </p>
        </Section>

        <Section n={4} title="El permiso del tutor">
          <p>
            Los datos de un menor solo se registran con el consentimiento de quien ejerce la patria potestad o la tutela. Al
            registrar a tu hijo confirmas que eres su mamá, papá o tutor y aceptas este aviso; guardamos la fecha y la versión
            que aceptaste. Si la tiendita sospecha que quien registró a un niño no es su tutor, puede pedir que se borre el
            registro.
          </p>
          <p>Puedes retirar tu permiso en cualquier momento borrando tus datos (ver el punto 7).</p>
        </Section>

        <Section n={5} title="Con quién los compartimos">
          <p>Solo con quien hace falta para procesar el cobro y mantener la app funcionando:</p>
          <List
            items={[
              <>
                <B>pey</B>, que conecta a Recreo con CoDi, y <B>el banco</B> que procesa el pago: reciben el celular del tutor, el
                monto y un concepto corto del cobro, solo para mandarlo y confirmarlo.
              </>,
              <>
                <B>Proveedores de hospedaje y base de datos</B> (<B>Vercel</B>, que aloja la aplicación, y <B>Prisma Postgres</B>, que guarda la base de datos), que guardan la
                información por encargo nuestro y no pueden usarla para nada más.
              </>,
              <>
                <B>Autoridades</B>, únicamente cuando una ley o una orden válida nos obligue.
              </>,
            ]}
          />
          <p>
            Estas transferencias son las necesarias para darte el servicio que pediste, por lo que la ley no exige un permiso
            adicional. No compartimos datos con nadie más.
          </p>
        </Section>

        <Section n={6} title="Cookies y rastreo">
          <p>
            Recreo no usa cookies de publicidad ni herramientas de rastreo. La tablet de la tiendita usa una cookie técnica para
            mantener abierta su sesión. Los tutores entran a su página privada con un enlace personal; cuídalo como cuidas tus
            mensajes, porque quien lo tenga puede ver lo que comió tu hijo.
          </p>
        </Section>

        <Section n={7} title="Cómo borrar tus datos">
          <p>
            En tu página privada de tutor está el botón <B>“Borrar mis datos”</B>. Al usarlo se borran tu celular, tu nombre
            corto, los datos de tus hijos, sus reglas, sus pedidos y el historial de cobros. Ya no se pueden registrar pedidos
            a su nombre.
          </p>
          <p>
            Si hay un cobro sin pagar de lo que ya se pidió, primero hay que pagarlo (o esperar a que llegue); después puedes
            borrar todo.
          </p>
          <p>
            También puedes pedir el borrado escribiendo a <B>{CORREO}</B>.
          </p>
        </Section>

        <Section n={8} title="Cuánto tiempo los guardamos">
          <List
            items={[
              "Datos del tutor y de sus hijos: mientras usen Recreo. Si pasan 12 meses sin pedidos, los borramos.",
              "Pedidos y cobros: hasta 12 meses después del cobro, para aclaraciones y obligaciones fiscales o contables; después se borran o se dejan sin datos que identifiquen a nadie.",
              "Si usas el botón “Borrar mis datos”, se eliminan en ese momento de la base de datos de Recreo; las copias de respaldo se borran solas en un máximo de 30 días.",
            ]}
          />
        </Section>

        <Section n={9} title="Tus derechos ARCO">
          <p>
            Tienes derecho a <B>Acceder</B> a tus datos y a los de tu hijo, <B>Rectificarlos</B> si están mal, <B>Cancelarlos</B>{" "}
            (que los borremos) y <B>Oponerte</B> a que los usemos para alguna finalidad. También puedes limitar su uso o revocar
            tu permiso.
          </p>
          <p>
            Para hacerlo, escribe a <B>{CORREO}</B> desde cualquier medio con: tu nombre, el celular registrado, qué derecho
            quieres ejercer y sobre qué datos, y algo que nos permita confirmar que eres el tutor (por ejemplo, responder desde
            el celular registrado). Te contestamos en un máximo de 20 días hábiles y, si procede, lo aplicamos en los 15 días
            hábiles siguientes. Es gratis.
          </p>
          <p>
            Muchas de estas cosas las puedes hacer tú mismo desde tu página privada: ver lo que comió tu hijo, cambiar sus reglas
            o borrar tus datos.
          </p>
          <p>
            Si no estás conforme con nuestra respuesta, puedes acudir a la autoridad de protección de datos personales (la
            Secretaría Anticorrupción y Buen Gobierno).
          </p>
        </Section>

        <Section n={10} title="Cambios a este aviso">
          <p>
            Si cambiamos este aviso, publicaremos la nueva versión en esta página con su fecha. Si el cambio afecta cómo usamos
            los datos de tus hijos, te lo avisaremos en tu página privada y te pediremos aceptarlo de nuevo.
          </p>
        </Section>
      </div>

      <p className="mt-8 text-center text-sm text-tinta-2">
        Cobros con CoDi a través de pey ·{" "}
        <Link href="/" className="font-bold underline decoration-mango decoration-2 underline-offset-4">
          Volver a Recreo
        </Link>
      </p>
    </div>
  );
}
