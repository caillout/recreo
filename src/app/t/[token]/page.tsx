import type { Metadata } from "next";
import Link from "next/link";
import { reconcileOnView } from "@/lib/charges";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { Logo } from "@/components/ui";
import { TutorPanel } from "@/components/tutor-panel";
import { getTutorView } from "@/lib/tutors";
import { looksLikeAccessToken } from "@/lib/token";
import { getBaseUrl } from "@/lib/url";

export const metadata: Metadata = { title: "Lo que comió hoy", robots: { index: false, follow: false } };

export default function TutorPage({ params, searchParams }: PageProps<"/t/[token]">) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-5 px-4 py-6 sm:py-8">
      <Link href="/" className="self-start">
        <Logo />
      </Link>
      <Suspense fallback={<div className="estampa h-96 animate-pulse" />}>
        <Body params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Body({ params, searchParams }: { params: PageProps<"/t/[token]">["params"]; searchParams: PageProps<"/t/[token]">["searchParams"] }) {
  await connection();
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  if (!looksLikeAccessToken(token)) notFound();
  let view = await getTutorView(token);
  if (!view) notFound();
  // Respaldo del webhook: si tiene cobros pendientes, le preguntamos a pey al abrir o refrescar.
  if ((await reconcileOnView({ tutorId: view.tutor.id })) > 0) view = (await getTutorView(token)) ?? view;
  const link = `${await getBaseUrl()}/t/${token}`;
  // Solo el tutor jurado ve la contraseña de la tablet de demostración (también va en las instrucciones de entrega).
  const tabletPassword = view.tutor.isJury ? process.env.ADMIN_PASSWORD || null : null;
  return <TutorPanel view={view} token={token} link={link} isNew={sp.nuevo === "1"} nowIso={new Date().toISOString()} tabletPassword={tabletPassword} />;
}
