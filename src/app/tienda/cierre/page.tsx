import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { CloseBoard } from "@/components/close-board";
import { Logo } from "@/components/ui";
import { getCloseBoard, getStore } from "@/lib/queries";

export const metadata: Metadata = { title: "Cierre del día" };

export default function CierrePage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-dvh place-items-center">
          <div className="animate-pulse">
            <Logo size="lg" />
          </div>
        </div>
      }
    >
      <Loader />
    </Suspense>
  );
}

async function Loader() {
  await connection();
  const now = new Date();
  const store = await getStore();
  const board = await getCloseBoard(store.id, now);
  return <CloseBoard storeName={store.name} beneficiary={store.beneficiaryName} nowIso={now.toISOString()} {...board} />;
}
