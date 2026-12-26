// Adelanta el reloj del SERVIDOR local para que venzan cuotas, códigos y contratos sin esperar. Se carga con
// `--require` (levantar.sh) y lee cuántos milisegundos sumar de un archivo que escribe la prueba.
const fs = require('node:fs');

const archivo = process.env.RELOJ_ARCHIVO;
const Real = Date;
let suma = 0;
let leido = 0;
const adelanto = () => {
  const ya = Real.now();
  if (ya - leido > 40) {
    leido = ya;
    try {
      suma = Number(fs.readFileSync(archivo, 'utf8')) || 0;
    } catch {
      suma = 0;
    }
  }
  return suma;
};
if (archivo) {
  globalThis.Date = class Date extends Real {
    constructor(...partes) {
      if (partes.length === 0) super(Real.now() + adelanto());
      else super(...partes);
    }
    static now() {
      return Real.now() + adelanto();
    }
  };
}
