import Link from "next/link";
import type { Metadata } from "next";
import { Bell, Logo, btn, cx } from "@/components/ui";

export const metadata: Metadata = { title: "No encontramos esta página" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center px-5 py-12 text-center">
      <Link href="/" aria-label="Recreo, inicio">
        <Logo size="sm" />
      </Link>

      <div className="estampa mt-8 w-full -rotate-1 p-8 sm:p-10">
        <span className="mx-auto grid size-20 rotate-12 place-items-center rounded-full border-2 border-tinta bg-mango shadow-estampa">
          <Bell className="size-[70%] text-mango-claro" />
        </span>
        <p className="mt-6 font-display text-6xl font-bold tracking-tight text-tinta-3 tabular">404</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-balance">Se nos fue el recreo…</h1>
        <p className="mt-3 text-lg text-tinta-2">
          Esta página no existe o ya se movió. Ya tocó la campana: mejor regresamos al salón.
        </p>
        <Link href="/" className={cx(btn.base, btn.primary, btn.lg, "mt-7")}>
          Volver al inicio
        </Link>
      </div>
    </main>
  );
}
