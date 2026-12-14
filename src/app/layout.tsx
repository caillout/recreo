import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import "./globals.css";

const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka", weight: ["500", "600", "700"] });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", weight: ["400", "600", "700", "800"] });

const appUrl = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3100");

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Recreo · lo que tu hijo comió hoy, un solo cobro al día",
    template: "%s · Recreo",
  },
  description:
    "La tiendita escolar registra el pedido, respeta las reglas del tutor y al final del día le llega un solo cobro CoDi al celular, con el detalle de lo que comió su hijo.",
  applicationName: "Recreo",
};

export const viewport: Viewport = { themeColor: "#1e3a2f" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-MX" className={`${fredoka.variable} ${nunito.variable}`}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
