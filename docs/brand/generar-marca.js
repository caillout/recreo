// Genera los íconos y la imagen para compartir de Recreo.
// Uso (desde la raíz del proyecto):  node docs/brand/generar-marca.js
// Requiere sharp (ya viene como dependencia de Next). Las letras usan "Arial Rounded MT Bold"
// (fuente de sistema en Windows) porque librsvg no puede cargar Fredoka desde Google Fonts.
const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "../..");
const APP = path.join(ROOT, "src/app");

const C = {
  papel: "#fbf6ea",
  papel2: "#f3ead6",
  linea: "#e3d8bf",
  tinta: "#1e3a2f",
  tinta2: "#44604f",
  mango: "#f5a524",
  mangoClaro: "#ffe3a8",
  sandia: "#e5484d",
  hoja: "#2f9e44",
  hojaClaro: "#cdeccf",
};

// La campana (mismo trazo que <Bell/> en src/components/ui.tsx, viewBox 32x32).
const bell = (fill = C.mangoClaro) => `
  <path d="M16 4.5c-5 0-8.5 3.8-8.5 9v4.8L5 22.5h22l-2.5-4.2v-4.8c0-5.2-3.5-9-8.5-9Z" fill="${fill}" stroke="${C.tinta}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M12.5 25.5a3.5 3.5 0 0 0 7 0" stroke="${C.tinta}" stroke-width="2.2" stroke-linecap="round" fill="none"/>
  <path d="M16 4.5V2.8" stroke="${C.tinta}" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M11 11.5c.4-1.6 1.6-2.9 3.2-3.4" stroke="#fff" stroke-width="1.8" stroke-linecap="round" fill="none" opacity=".8"/>`;

// Círculo mango con borde de tinta y la campana ladeada, centrado en (cx, cy).
const mark = (cx, cy, r, border, k = 1.38) => `
  <circle cx="${cx}" cy="${cy}" r="${r - border / 2}" fill="${C.mango}" stroke="${C.tinta}" stroke-width="${border}"/>
  <g transform="translate(${cx} ${cy + r * 0.02}) rotate(-12) scale(${(r * k) / 32}) translate(-16 -15.5)">${bell()}</g>`;

// Ícono base: el sello completo en 512x512, fondo transparente.
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${mark(256, 256, 252, 30)}</svg>`;
// Favicon: borde más delgado y campana más grande para que se lea a 16px.
const fav = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${mark(256, 256, 256, 26, 1.62)}</svg>`;
// Apple: cuadrado lleno (iOS redondea las esquinas). Papel de fondo y el sello encima.
const apple = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${C.papel}"/>${mark(256, 256, 200, 22)}</svg>`;

const grid = (w, h, step) => {
  let s = "";
  for (let x = step; x < w; x += step) s += `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${C.linea}" stroke-width="2"/>`;
  for (let y = step; y < h; y += step) s += `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${C.linea}" stroke-width="2"/>`;
  return s;
};

const FONT = `font-family="Arial Rounded MT Bold, Segoe UI, sans-serif"`;
const BODY = `font-family="Segoe UI, sans-serif"`;

// Imagen para compartir (WhatsApp, redes): 1200x630.
const og = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${C.papel}"/>
  ${grid(1200, 630, 42)}
  <line x1="96" y1="0" x2="96" y2="630" stroke="${C.sandia}" stroke-width="3" opacity=".55"/>

  <!-- logo -->
  ${mark(180, 132, 56, 6)}
  <text x="256" y="160" ${FONT} font-size="80" fill="${C.tinta}">Recreo</text>

  <!-- frase -->
  <rect x="128" y="276" width="500" height="40" rx="6" fill="${C.mangoClaro}"/>
  <text x="132" y="300" ${FONT} font-size="58" fill="${C.tinta}">Lo que tu hijo</text>
  <text x="132" y="368" ${FONT} font-size="58" fill="${C.tinta}">comió hoy,</text>
  <rect x="128" y="414" width="560" height="40" rx="6" fill="${C.mangoClaro}"/>
  <text x="132" y="436" ${FONT} font-size="58" fill="${C.tinta}">un solo cobro al día.</text>
  <text x="132" y="530" ${BODY} font-weight="600" font-size="30" fill="${C.tinta2}">Sin efectivo. Con las reglas del tutor.</text>

  <!-- celular con la notificación -->
  <g transform="translate(790 70) rotate(4)">
    <rect x="6" y="6" width="320" height="500" rx="44" fill="${C.tinta}"/>
    <rect x="0" y="0" width="320" height="500" rx="44" fill="${C.tinta}"/>
    <rect x="14" y="14" width="292" height="472" rx="32" fill="${C.papel2}"/>
    <rect x="120" y="26" width="80" height="14" rx="7" fill="${C.tinta}"/>
    <text x="160" y="110" text-anchor="middle" ${FONT} font-size="52" fill="${C.tinta}">17:05</text>
    <text x="160" y="140" text-anchor="middle" ${BODY} font-size="18" fill="${C.tinta2}">martes</text>
    <!-- tarjeta de la notificación -->
    <rect x="34" y="184" width="258" height="150" rx="20" fill="${C.tinta}"/>
    <rect x="28" y="178" width="258" height="150" rx="20" fill="#fff" stroke="${C.tinta}" stroke-width="3"/>
    ${mark(58, 210, 16, 2.5)}
    <text x="82" y="217" ${BODY} font-weight="700" font-size="18" fill="${C.tinta}">Recreo · CoDi</text>
    <text x="44" y="260" ${BODY} font-weight="700" font-size="21" fill="${C.tinta}">Sofía: torta + agua</text>
    <text x="44" y="306" ${FONT} font-size="36" fill="${C.tinta}">$35</text>
    <rect x="186" y="282" width="86" height="32" rx="16" fill="${C.hoja}" stroke="${C.tinta}" stroke-width="2.5"/>
    <text x="229" y="304" text-anchor="middle" ${BODY} font-weight="700" font-size="17" fill="#fff">Pagar</text>
    <text x="160" y="400" text-anchor="middle" ${BODY} font-size="18" fill="${C.tinta2}">un solo cobro al día</text>
  </g>
</svg>`;

const png = (svg, w, h = w) => sharp(Buffer.from(svg), { density: 384 }).resize(w, h).png().toBuffer();

function ico(entries) {
  const head = Buffer.alloc(6 + 16 * entries.length);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(entries.length, 4);
  let off = head.length;
  entries.forEach(({ size, buf }, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size % 256, e);
    head.writeUInt8(size % 256, e + 1);
    head.writeUInt16LE(1, e + 4);
    head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(buf.length, e + 8);
    head.writeUInt32LE(off, e + 12);
    off += buf.length;
  });
  return Buffer.concat([head, ...entries.map((x) => x.buf)]);
}

(async () => {
  fs.writeFileSync(path.join(APP, "icon.svg"), icon);
  fs.writeFileSync(path.join(APP, "apple-icon.png"), await png(apple, 180));
  const sizes = [16, 32, 48];
  fs.writeFileSync(path.join(APP, "favicon.ico"), ico(await Promise.all(sizes.map(async (size) => ({ size, buf: await png(fav, size) })))));
  fs.writeFileSync(path.join(APP, "opengraph-image.png"), await sharp(Buffer.from(og)).resize(1200, 630).png().toBuffer());
  fs.writeFileSync(path.join(__dirname, "og.svg"), og);

  // Hoja de revisión (no se publica): OG + íconos a varios tamaños.
  await sharp({ create: { width: 1240, height: 940, channels: 4, background: "#ffffff" } })
    .composite([
      { input: path.join(APP, "opengraph-image.png"), left: 20, top: 20 },
      { input: await png(icon, 256), left: 20, top: 670 },
      { input: path.join(APP, "apple-icon.png"), left: 300, top: 670 },
      { input: await png(fav, 16), left: 500, top: 700 },
      { input: await png(fav, 32), left: 530, top: 692 },
      { input: await png(fav, 48), left: 580, top: 684 },
      { input: await sharp(await png(fav, 16)).resize(128, 128, { kernel: "nearest" }).toBuffer(), left: 660, top: 670 },
    ])
    .png()
    .toFile(path.join(__dirname, "preview.png"));
  console.log("Listo: icon.svg, apple-icon.png, favicon.ico, opengraph-image.png (+ docs/brand/preview.png)");
})();
