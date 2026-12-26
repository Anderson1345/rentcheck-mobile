// El mismo salto en el tiempo para el servidor local (reloj.cjs) y para la app.
import { carpeta } from './direccion';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('node:fs') as { writeFileSync(r: string, c: string): void };
const Real = Date;
let suma = 0;

class DateAdelantado extends Real {
  constructor(...partes: unknown[]) {
    // @ts-expect-error se pasan las mismas partes que recibió
    super(...(partes.length === 0 ? [Real.now() + suma] : partes));
  }
  static now() {
    return Real.now() + suma;
  }
}

async function poner(ms: number) {
  suma = ms;
  globalThis.Date = ms === 0 ? Real : (DateAdelantado as DateConstructor);
  fs.writeFileSync(`${carpeta()}/reloj`, String(ms));
  // El servidor vuelve a leer el archivo cada 40 ms.
  await new Promise((r) => setTimeout(r, 80));
}

/** Días desde el presente de verdad. La sesión dura poco: después hay que volver a entrar (`persona.entrar()`). */
export const saltarADia = (dias: number) => poner(dias * 86_400_000);
export const volverAlPresente = () => poner(0);
