"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Vuelve a pedir la página cada `ms` mientras `active`: así el pago confirmado por el banco aparece solo. */
export function AutoRefresh({ ms = 4000, active = true }: { ms?: number; active?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), ms);
    return () => clearInterval(t);
  }, [router, ms, active]);
  return null;
}
