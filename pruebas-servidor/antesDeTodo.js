/* global Buffer */
// Comprueba que el servidor es local y contesta, y deja los archivos de ejemplo (dibujados aquí: ninguna foto de nadie).
const fs = require('node:fs');
const path = require('node:path');

const sharp = require('sharp');

const { carpeta, direccionLocal } = require('./direccion');

const dibujo = (texto, color, ancho = 1200, alto = 900) =>
  sharp(
    Buffer.from(
      `<svg width="${ancho}" height="${alto}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="${color}"/><text x="60" y="${alto / 2}" font-size="90" fill="#fff">${texto}</text></svg>`,
    ),
  );

const PDF = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]>>endobj
trailer<</Root 1 0 R>>
%%EOF
`;

module.exports = async () => {
  const direccion = direccionLocal();
  const respuesta = await fetch(`${direccion}/legal/politica/version`).catch(() => null);
  if (!respuesta?.ok) throw new Error(`Nadie contesta en ${direccion}. Levántalo como dice pruebas-servidor/README.md.`);
  const en = carpeta();
  fs.mkdirSync(en, { recursive: true });
  fs.writeFileSync(path.join(en, 'reloj'), '0');
  const colores = { sala: '#54707a', cocina: '#7a6a54', bano: '#5a7a54', factura: '#6a547a', comprobante: '#7a5454' };
  for (const [nombre, color] of Object.entries(colores)) {
    await dibujo(nombre, color).jpeg({ quality: 70 }).toFile(path.join(en, `${nombre}.jpg`));
  }
  await dibujo('png', '#333').png().toFile(path.join(en, 'foto.png'));
  fs.writeFileSync(path.join(en, 'papel.pdf'), PDF);
  // Dice que es una foto y no lo es: el servidor responde ARCHIVO_CONTENIDO_INVALIDO.
  fs.writeFileSync(path.join(en, 'falsa.jpg'), 'esto no es una foto');
};
