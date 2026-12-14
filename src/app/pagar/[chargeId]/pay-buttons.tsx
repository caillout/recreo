"use client";

import { useState, useTransition } from "react";
import { requestQrAction, resendPushAction } from "./actions";
import { btn, cx } from "@/components/ui";

export function QrButton({ chargeId }: { chargeId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <button
        onClick={() => start(async () => setMsg((await requestQrAction(chargeId)).message ?? null))}
        disabled={pending}
        className={cx(btn.base, btn.primary, btn.lg, "w-full")}
      >
        {pending ? "Generando QR…" : "Mostrar QR para pagar"}
      </button>
      {msg && <p className="font-semibold text-sandia">{msg}</p>}
    </div>
  );
}

export function ResendButton({ chargeId }: { chargeId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-1">
      <button
        onClick={() => start(async () => setMsg((await resendPushAction(chargeId)).message ?? null))}
        disabled={pending}
        className="font-bold underline decoration-2 underline-offset-4 disabled:opacity-50"
      >
        {pending ? "Mandando…" : "Mándamelo otra vez al celular"}
      </button>
      {msg && <p className="text-sm">{msg}</p>}
    </div>
  );
}
