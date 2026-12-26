// El servidor de mentira visto desde la red: lo que contesta el borde de Render mientras el servidor duerme y lo que
// contesta el servidor cuando despierta. A diferencia de `servidor.ts` (que reemplaza a `api`), aquí corre el cliente
// real: se reemplaza `fetch` y el cargador nativo de archivos. Nada sale a la red.

/** Lo que le pasa a una petición antes (o en vez) de que la atienda el servidor. */
export type Tropiezo =
  /** El borde la rechaza: el servidor no la vio. */
  | 429
  | 502
  | 503
  | 504
  /** No contesta nadie hasta que la app se cansa. */
  | 'cuelga'
  /** Se corta la red antes de llegar. */
  | 'sin-red'
  /** El servidor la atendió, pero la respuesta se perdió: vuelve un 502 del borde o se corta la red. */
  | '502-atendida'
  | 'cortada-atendida';

export interface PeticionBorde {
  metodo: string;
  ruta: string;
  token: string | null;
  clave: string | null;
  cuerpo: unknown;
  /** Instante en que llegó (ms). */
  en: number;
}

export interface RespuestaBorde {
  status: number;
  texto: string;
  cabeceras: Record<string, string>;
}

export const HTML_DEL_BORDE = '<!DOCTYPE html><html><body>Service waking up</body></html>';

const json = (status: number, cuerpo: unknown): RespuestaBorde => ({
  status,
  texto: cuerpo === undefined ? '' : JSON.stringify(cuerpo),
  cabeceras: { 'content-type': 'application/json' },
});

/** Un error como los arma el filtro global del servidor. */
export const errorDelServidor = (status: number, codigo: string, mensaje = codigo) => ({
  __error: { statusCode: status, codigo, mensaje, message: mensaje },
});

const delBorde = (status: number): RespuestaBorde => ({
  status,
  texto: status === 429 ? 'Too Many Requests' : HTML_DEL_BORDE,
  cabeceras: {
    'content-type': status === 429 ? 'text/plain' : 'text/html',
    ...(status === 429 ? { 'x-render-routing': 'hibernate-rate-limited' } : {}),
  },
});

const POLITICA = {
  version: '2026-01',
  url: 'https://ejemplo.test/politica',
  vigente_desde: '2026-01-01',
  borrador: false,
};

function crearBorde() {
  let rutas = new Map<string, unknown>();
  let guion: Tropiezo[] = [];
  let siempre: Tropiezo | null = null;
  let latencia = 50;
  let enCurso = 0;
  let colgadas: (() => void)[] = [];
  const estado = {
    /** Todo lo que salió del teléfono, llegara o no. */
    peticiones: [] as PeticionBorde[],
    /** Lo que de verdad atendió el servidor. */
    atendidas: [] as PeticionBorde[],
    /** El máximo de peticiones a la vez. */
    maximo: 0,
  };

  function atender(peticion: PeticionBorde): RespuestaBorde {
    estado.atendidas.push(peticion);
    const clave = `${peticion.metodo} ${peticion.ruta}`;
    if (clave === 'GET /legal/politica/version') return json(200, POLITICA);
    if (!rutas.has(clave)) {
      return json(404, { statusCode: 404, codigo: 'RUTA_NO_ENCONTRADA', mensaje: clave, message: clave });
    }
    const respuesta = rutas.get(clave);
    const valor = typeof respuesta === 'function' ? (respuesta as (p: PeticionBorde) => unknown)(peticion) : respuesta;
    if (valor && typeof valor === 'object' && '__error' in valor) {
      const error = (valor as { __error: { statusCode: number } }).__error;
      return json(error.statusCode, error);
    }
    return json(peticion.metodo === 'POST' ? 201 : 200, valor);
  }

  const cortar = () => new TypeError('Network request failed');

  async function pasar(peticion: PeticionBorde, senal?: AbortSignal | null): Promise<RespuestaBorde> {
    estado.peticiones.push(peticion);
    enCurso += 1;
    estado.maximo = Math.max(estado.maximo, enCurso);
    const tropiezo = guion.length > 0 ? (guion.shift() as Tropiezo) : siempre;
    try {
      return await new Promise<RespuestaBorde>((resolver, rechazar) => {
        const abortar = () => rechazar(new DOMException('Aborted', 'AbortError'));
        if (senal?.aborted) return abortar();
        senal?.addEventListener('abort', abortar);
        if (tropiezo === 'cuelga') {
          colgadas.push(() => rechazar(cortar()));
          return undefined;
        }
        setTimeout(() => {
          if (tropiezo === null) resolver(atender(peticion));
          else if (tropiezo === 'sin-red') rechazar(cortar());
          else if (tropiezo === 'cortada-atendida') {
            atender(peticion);
            rechazar(cortar());
          } else if (tropiezo === '502-atendida') {
            atender(peticion);
            resolver(delBorde(502));
          } else resolver(delBorde(tropiezo));
        }, latencia);
        return undefined;
      });
    } finally {
      enCurso -= 1;
    }
  }

  const rutaDe = (url: string) => url.replace(/^https?:\/\/[^/]+/, '');
  const cabecera = (cabeceras: Record<string, string>, nombre: string) =>
    Object.entries(cabeceras).find(([k]) => k.toLowerCase() === nombre.toLowerCase())?.[1] ?? null;

  function cuerpoDe(cuerpo: unknown): unknown {
    if (typeof cuerpo !== 'string') return cuerpo ?? undefined;
    try {
      return JSON.parse(cuerpo);
    } catch {
      return cuerpo;
    }
  }

  const anotar = (metodo: string, url: string, cabeceras: Record<string, string>, cuerpo: unknown) => ({
    metodo,
    ruta: rutaDe(url),
    token: cabecera(cabeceras, 'Authorization'),
    clave: cabecera(cabeceras, 'Idempotency-Key'),
    cuerpo: cuerpoDe(cuerpo),
    en: Date.now(),
  });

  const borde = {
    get peticiones() {
      return estado.peticiones;
    },
    get atendidas() {
      return estado.atendidas;
    },
    get maximo() {
      return estado.maximo;
    },
    /** `cuando('GET /contratos', [...])`; una función recibe la petición y `errorDelServidor(...)` la rechaza. */
    cuando(ruta: string, respuesta: unknown) {
      rutas.set(ruta, respuesta);
      return borde;
    },
    /** Lo que le pasa a cada petición que llegue, en orden; después sigue como estaba. */
    tropezar(...pasos: Tropiezo[]) {
      guion.push(...pasos);
      return borde;
    },
    /** Hasta nuevo aviso, a todas les pasa lo mismo. */
    caer(tropiezo: Tropiezo) {
      guion = [];
      siempre = tropiezo;
      return borde;
    },
    despertar() {
      guion = [];
      siempre = null;
      return borde;
    },
    /** Corta las que siguen colgadas: al terminar la prueba no debe quedar ninguna en curso. */
    soltar() {
      for (const cortarla of colgadas) cortarla();
      colgadas = [];
    },
    demorar(ms: number) {
      latencia = ms;
      return borde;
    },
    /** Las que salieron hacia una ruta: `hechas('GET /contratos')`. */
    hechas: (ruta: string) => estado.peticiones.filter((p) => `${p.metodo} ${p.ruta}` === ruta),
    /** Las que atendió el servidor. */
    recibidas: (ruta: string) => estado.atendidas.filter((p) => `${p.metodo} ${p.ruta}` === ruta),
    olvidar() {
      estado.peticiones = [];
      estado.atendidas = [];
      estado.maximo = 0;
    },
    reiniciar() {
      rutas = new Map();
      guion = [];
      siempre = null;
      latencia = 50;
      enCurso = 0;
      colgadas = [];
      borde.olvidar();
    },
    /** Reemplaza a `fetch`. */
    fetch: async (url: string, init: RequestInit = {}): Promise<Response> => {
      const r = await pasar(
        anotar(init.method ?? 'GET', url, (init.headers ?? {}) as Record<string, string>, init.body),
        init.signal,
      );
      return new Response(r.texto === '' ? null : r.texto, { status: r.status, headers: r.cabeceras });
    },
    /** Reemplaza al cargador nativo (`createUploadTask`). */
    tareaDeSubida: (
      url: string,
      uri: string,
      opciones: { headers?: Record<string, string>; parameters?: Record<string, string> },
    ) => {
      const control = new AbortController();
      return {
        cancelAsync: async () => control.abort(),
        uploadAsync: async () => {
          const r = await pasar(
            anotar('POST', url, opciones.headers ?? {}, { ...opciones.parameters, archivo: uri }),
            control.signal,
          );
          return { status: r.status, body: r.texto };
        },
      };
    },
  };
  return borde;
}

export const borde = crearBorde();
