import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Counter } from "@/components/counter";
import { Logo } from "@/components/ui";
import { getCounter, getStore } from "@/lib/queries";

export const metadata: Metadata = { title: "Tiendita" };

export default function TiendaPage() {
  return (
    <Suspense fallback={<CounterSkeleton />}>
      <CounterLoader />
    </Suspense>
  );
}

async function CounterLoader() {
  await connection();
  const now = new Date();
  const store = await getStore();
  const data = await getCounter(store.id, now);
  return <Counter storeName={store.name} schoolName={store.schoolName} nowIso={now.toISOString()} {...data} />;
}

function CounterSkeleton() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="animate-pulse">
        <Logo size="lg" />
      </div>
    </div>
  );
}
