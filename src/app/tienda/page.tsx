import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Counter } from "@/components/counter";
import { Logo } from "@/components/ui";
import { getCounter, getStore } from "@/lib/queries";

export const metadata: Metadata = { title: "Tiendita" };

export default function TiendaPage({ searchParams }: PageProps<"/tienda">) {
  return (
    <Suspense fallback={<CounterSkeleton />}>
      <CounterLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function CounterLoader({ searchParams }: { searchParams: PageProps<"/tienda">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const initialChildId = typeof sp.nino === "string" ? sp.nino : null;
  const now = new Date();
  const store = await getStore();
  const data = await getCounter(store.id, now);
  return <Counter storeName={store.name} schoolName={store.schoolName} nowIso={now.toISOString()} initialChildId={initialChildId} {...data} />;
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
