import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RegistrationForm } from "./registration-form";
import { Logo } from "@/components/ui";

export const metadata: Metadata = { title: "Registrar a mi hijo" };

export default function RegistroPage({ searchParams }: PageProps<"/registro">) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-6 px-4 py-6 sm:py-10">
      <Link href="/" className="self-start">
        <Logo />
      </Link>
      <Suspense fallback={<div className="estampa h-96 animate-pulse" />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/registro">["searchParams"] }) {
  const sp = await searchParams;
  const jury = sp.jurado === "1";
  return <RegistrationForm jury={jury} />;
}
