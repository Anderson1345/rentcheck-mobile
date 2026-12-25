// Un servidor de mentira para probar caminos enteros: cada ruta responde un valor, una función o un error, y queda
// anotado todo lo que la app mandó. Se usa así en cada prueba (jest.mock no puede vivir aquí):
//   jest.mock('../api/cliente', () => ({
//     ...jest.requireActual('../api/cliente'),
//     api: jest.requireActual('../pruebas/servidor').servidor.api,
//   }));

export interface Llamada {
  metodo: string;
  ruta: string;
  cuerpo?: unknown;
  /** De una subida: el archivo y las cabeceras. */
  archivo?: { uri: string; name: string; type: string } | null;
  campo?: string;
  encabezados?: Record<string, string>;
}

type Respuesta = unknown | ((llamada: Llamada) => unknown);

function crearServidor() {
  const rutas = new Map<string, Respuesta>();
  const llamadas: Llamada[] = [];
  let caido: Error | null = null;

  async function atender(llamada: Llamada): Promise<unknown> {
    llamadas.push(llamada);
    if (caido) throw caido;
    const clave = `${llamada.metodo} ${llamada.ruta}`;
    if (!rutas.has(clave)) throw new Error(`Ruta inesperada: ${clave}`);
    const respuesta = rutas.get(clave);
    const valor = typeof respuesta === 'function' ? await respuesta(llamada) : respuesta;
    if (valor instanceof Error) throw valor;
    return valor;
  }

  type Opciones = { encabezados?: Record<string, string> } | undefined;
  const conCuerpo = (metodo: string) => (ruta: string, cuerpo?: unknown, opciones?: Opciones) =>
    atender({ metodo, ruta, cuerpo, encabezados: opciones?.encabezados });

  return {
    llamadas,
    /** `cuando('GET /contratos', [...])`. Una función recibe la llamada; un Error la rechaza. */
    cuando(ruta: string, respuesta: Respuesta) {
      rutas.set(ruta, respuesta);
      return this;
    },
    /** Todo falla con ese error, como sin conexión, hasta `reiniciar`. */
    caer(error: Error) {
      caido = error;
    },
    /** Las llamadas a una ruta: `hechas('POST /pagos')`. */
    hechas(ruta: string) {
      return llamadas.filter((l) => `${l.metodo} ${l.ruta}` === ruta);
    },
    reiniciar() {
      caido = null;
      rutas.clear();
      llamadas.length = 0;
    },
    api: {
      get: conCuerpo('GET'),
      post: conCuerpo('POST'),
      put: conCuerpo('PUT'),
      patch: conCuerpo('PATCH'),
      delete: conCuerpo('DELETE'),
      postConEstado: async (ruta: string, cuerpo?: unknown, opciones?: Opciones) => ({
        status: 201,
        cuerpo: await conCuerpo('POST')(ruta, cuerpo, opciones),
      }),
      subirArchivo: (
        ruta: string,
        campo: string,
        archivo: Llamada['archivo'],
        cuerpo?: unknown,
        opciones?: Opciones,
      ) =>
        atender({ metodo: 'POST', ruta, campo, archivo, cuerpo, encabezados: opciones?.encabezados }),
      descargar: async (ruta: string, destino: string) => {
        await atender({ metodo: 'GET', ruta });
        return destino;
      },
    },
  };
}

export const servidor = crearServidor();
