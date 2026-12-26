// La red entre la app y el servidor local: anota cada petición y deja ponerla lenta, apagarla o cortarla a mitad de un
// envío. Todo pasa por aquí: el `fetch` de la app y lo que sube y baja el teléfono (archivos.ts).
import { direccionLocal } from './direccion';

declare const deNode: { fetch: typeof fetch; Date: DateConstructor };

export interface Peticion {
  metodo: string;
  /** Con sus parámetros, sin la dirección del servidor. */
  ruta: string;
  estado: number | null;
  /** Lo que respondió, si era JSON. */
  respuesta?: unknown;
  cuerpo?: unknown;
  encabezados: Record<string, string>;
}

type Donde = string | RegExp;
type Falla = { cual: Donde; como: 'antes' | 'despues'; veces: number };

const coincide = (cual: Donde, linea: string) =>
  typeof cual === 'string' ? linea.includes(cual) : cual.test(linea);

const peticiones: Peticion[] = [];
let fallas: Falla[] = [];
let demora = 0;
let apagado = false;
let enVuelo = 0;
let origen = 1;
let usos = 0;

/** El servidor limita por dirección: cada tanto se llega desde otra, como otra persona. */
function direccionDeOrigen(): string {
  usos += 1;
  if (usos % 4 === 0) origen += 1;
  return `10.${(origen >> 16) & 255}.${(origen >> 8) & 255}.${origen & 255}`;
}
origen = Math.floor(Math.random() * 16_000_000);

const cortada = () => new TypeError('Network request failed');
const esperar = (ms: number, senal?: AbortSignal | null) =>
  new Promise<void>((resolver, rechazar) => {
    const reloj = setTimeout(resolver, ms);
    senal?.addEventListener('abort', () => {
      clearTimeout(reloj);
      rechazar(new Error('Aborted'));
    });
  });

/** `https://nube-a.supabase.co/…` no existe: es el almacén de mentira de esta máquina. */
const ALMACEN: Record<string, number> = { a: 4999, b: 4998, p: 4997 };
export const enEstaMaquina = (url: string) =>
  url.replace(/^https:\/\/nube-([abp])\.supabase\.co/, (_, c: string) => `http://127.0.0.1:${ALMACEN[c]}`);

async function pedir(url: string, init: RequestInit = {}): Promise<Response> {
  const base = direccionLocal();
  const destino = enEstaMaquina(url);
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(destino)) throw new Error(`Las pruebas no salen de esta máquina: ${url}`);
  const encabezados = { ...(init.headers as Record<string, string>) };
  const delServidor = destino.startsWith(base);
  const ruta = delServidor ? destino.slice(base.length) : destino;
  const anotada: Peticion = { metodo: init.method ?? 'GET', ruta, estado: null, encabezados };
  if (typeof init.body === 'string') anotada.cuerpo = JSON.parse(init.body);
  peticiones.push(anotada);
  const linea = `${anotada.metodo} ${ruta}`;
  const falla = fallas.find((f) => f.veces > 0 && coincide(f.cual, linea));
  enVuelo += 1;
  try {
    if (demora) await esperar(demora, init.signal);
    if (apagado) throw cortada();
    if (falla) falla.veces -= 1;
    if (falla?.como === 'antes') throw cortada();
    // La señal de la app es de otro entorno: aquí solo se deja de esperar.
    const { signal, ...resto } = init;
    const respuesta = await deNode.fetch(destino, {
      ...resto,
      headers: { ...encabezados, 'X-Forwarded-For': direccionDeOrigen() },
    });
    if (signal?.aborted) throw new Error('Aborted');
    anotada.estado = respuesta.status;
    // Llegó y quedó hecho, pero la app no se entera.
    if (falla?.como === 'despues') {
      await respuesta.arrayBuffer();
      throw cortada();
    }
    if (respuesta.headers.get('content-type')?.includes('json')) {
      anotada.respuesta = await respuesta.clone().json().catch(() => undefined);
    }
    return respuesta;
  } finally {
    enVuelo -= 1;
  }
}

export const red = {
  pedir,
  peticiones,
  /** Cuántas van en camino. */
  ocupada: () => enVuelo > 0,
  /** Lo pedido desde la última vez que se borró: «GET /contratos». */
  lineas: () => peticiones.map((p) => `${p.metodo} ${p.ruta}`),
  ultima: (cual: Donde) => peticiones.filter((p) => coincide(cual, `${p.metodo} ${p.ruta}`)).at(-1),
  olvidar: () => void (peticiones.length = 0),
  /** Cada petición tarda eso de más. */
  lenta: (ms: number) => void (demora = ms),
  apagar: () => void (apagado = true),
  encender: () => void (apagado = false),
  /** Se corta sin llegar al servidor. */
  cortarAntes: (cual: Donde, veces = 1) => void fallas.push({ cual, como: 'antes', veces }),
  /** Llega y queda hecho, pero la respuesta se pierde: el caso que duplica. */
  cortarDespues: (cual: Donde, veces = 1) => void fallas.push({ cual, como: 'despues', veces }),
  normal() {
    fallas = [];
    demora = 0;
    apagado = false;
  },
};
