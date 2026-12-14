import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { Logo, btn, cx } from "@/components/ui";
import { gateEnabled } from "@/lib/session";

export const metadata: Metadata = { title: "Entrar a la tiendita" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-4 py-12">
      <Logo size="lg" />
      <div className="estampa w-full max-w-sm space-y-5 p-6 sm:p-7">
        <div>
          <h1 className="font-display text-2xl font-bold">Hora del recreo 🔔</h1>
          <p className="mt-1 text-tinta-2">Entra para registrar los pedidos de hoy.</p>
        </div>
        <Suspense fallback={<div className="h-36" />}>
          <LoginBody searchParams={searchParams} />
        </Suspense>
      </div>
      <Link href="/privacidad" className="text-sm font-semibold text-tinta-2 underline underline-offset-2">
        Aviso de privacidad
      </Link>
    </main>
  );
}

async function LoginBody({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  const raw = typeof sp.from === "string" ? sp.from : "/tienda";
  const from = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/tienda";
  if (!gateEnabled()) {
    return (
      <div className="space-y-4">
        <p className="rounded-xl border-2 border-dashed border-tinta bg-mango-claro px-3 py-2 text-sm">
          No hay contraseña configurada (ADMIN_PASSWORD), así que en desarrollo la tiendita está abierta.
        </p>
        <Link href="/tienda" className={cx(btn.base, btn.primary, btn.lg, "w-full")}>
          Ir a la tiendita
        </Link>
      </div>
    );
  }
  return <LoginForm from={from} />;
}
