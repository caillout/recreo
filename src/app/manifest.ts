import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Recreo · lo que tu hijo comió hoy, un solo cobro al día",
    short_name: "Recreo",
    description:
      "La tiendita de la escuela registra el pedido, respeta las reglas del tutor y al final del día llega un solo cobro CoDi con el detalle.",
    lang: "es-MX",
    start_url: "/",
    display: "standalone",
    background_color: "#fbf6ea",
    theme_color: "#1e3a2f",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
      { src: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
    ],
  };
}
