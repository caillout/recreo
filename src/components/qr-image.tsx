import QRCode from "qrcode";

/** Dibuja el qrString CoDi en el servidor, con botón para guardarlo y subirlo desde la galería del banco. */
export async function QrImage({ value, size = 240, downloadName }: { value: string; size?: number; downloadName: string }) {
  const src = await QRCode.toDataURL(value, { margin: 1, width: size * 2, errorCorrectionLevel: "M", color: { dark: "#1e3a2f", light: "#ffffff" } });
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="rounded-2xl border-2 border-tinta bg-white p-3 shadow-estampa">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={size} height={size} alt="Código QR de cobro CoDi" />
      </div>
      <a href={src} download={downloadName} className="font-bold underline decoration-2 underline-offset-4">
        ⬇️ Guardar QR en mi celular
      </a>
    </div>
  );
}
