"use client";

import { useActionState } from "react";
import { login, type LoginState } from "./actions";
import { btn, cx } from "@/components/ui";

export function LoginForm({ from }: { from: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="from" value={from} />
      <label className="block">
        <span className="font-bold">Contraseña de la tiendita</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          aria-invalid={!!state.error}
          className="mt-1.5 w-full rounded-xl border-2 border-tinta bg-white px-4 py-3 text-lg focus:outline-none focus:ring-4 focus:ring-mango/50"
        />
      </label>
      {state.error && (
        <p className="rounded-xl border-2 border-sandia bg-sandia-claro px-3 py-2 font-semibold" role="alert">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className={cx(btn.base, btn.primary, btn.lg, "w-full")}>
        {pending ? "Entrando…" : "Abrir la tiendita"}
      </button>
    </form>
  );
}
