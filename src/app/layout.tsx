import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Recreo · lo que tu hijo comió hoy, un solo cobro al día",
  description:
    "La tiendita escolar registra el pedido, respeta las reglas del tutor y al final del día llega un solo cobro CoDi al celular del tutor.",
};

export const viewport: Viewport = { themeColor: "#1f3d2b" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-MX">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
