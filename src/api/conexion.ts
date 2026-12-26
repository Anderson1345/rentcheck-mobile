// Si el servidor está despierto, uno solo para toda la app. Render gratis lo duerme tras 15 min sin tráfico y, mientras
// despierta (cerca de un minuto), contesta su borde: 429, 502, 503 o 504. Aquí una sola petición pregunta si ya
// despertó y las demás esperan. Quién pregunta y cómo lo pone cliente.ts.

/** Render duerme el servicio tras 15 min sin tráfico; con más de 10 min sin respuesta se asume dormido. */
export const INACTIVIDAD_SERVIDOR_DORMIDO_MS = 10 * 60_000;
/** Lo que se espera entre una pregunta y la siguiente; la última se repite. */
export const PAUSAS_ENTRE_PREGUNTAS_MS = [5_000, 10_000, 15_000, 20_000, 25_000] as const;
/** Pasado esto se deja de preguntar y se le dice a la persona. */
export const ESPERA_MAXIMA_MS = 2 * 60_000;

export type EstadoConexion = 'despierto' | 'conectando' | 'sinRespuesta';

export interface FotoConexion {
  estado: EstadoConexion;
  /** Desde cuándo espera la petición que más lleva esperando; null si nadie espera. */
  esperandoDesde: number | null;
}

export interface Conexion {
  leer: () => FotoConexion;
  suscribir: (avisar: () => void) => () => void;
  /** ¿Hay que preguntar antes de pedir algo? */
  dormida: () => boolean;
  /** Contestó el servidor (no el borde): sigue todo lo que esperaba. */
  respondio: (en?: number) => void;
  /** Contestó el borde, o nadie: lo próximo vuelve a preguntar. */
  perdida: () => void;
  /**
   * Pregunta hasta que el servidor conteste. `preguntar` termina bien solo si contestó el servidor. Mientras una
   * vuelta está en curso, todas comparten la misma. Devuelve false si se acabó la espera.
   */
  despertar: (preguntar: (senal: AbortSignal) => Promise<unknown>) => Promise<boolean>;
  /** Igual, pero alguien espera el resultado: es lo que se le muestra a la persona. */
  esperar: (preguntar: (senal: AbortSignal) => Promise<unknown>) => Promise<boolean>;
}

interface Vuelta {
  promesa: Promise<boolean>;
  terminar: (desperto: boolean) => void;
}

export function crearConexion(ahora: () => number = () => Date.now()): Conexion {
  let foto: FotoConexion = { estado: 'despierto', esperandoDesde: null };
  let ultimaRespuestaEn: number | null = null;
  let vuelta: Vuelta | null = null;
  const oyentes = new Set<() => void>();

  function poner(cambio: Partial<FotoConexion>) {
    const nueva = { ...foto, ...cambio };
    if (nueva.estado === foto.estado && nueva.esperandoDesde === foto.esperandoDesde) return;
    foto = nueva;
    for (const avisar of [...oyentes]) avisar();
  }

  function empezarVuelta(preguntar: (senal: AbortSignal) => Promise<unknown>): Vuelta {
    const control = new AbortController();
    let acabada = false;
    let pausa: ReturnType<typeof setTimeout> | undefined;
    let resolver!: (desperto: boolean) => void;
    const promesa = new Promise<boolean>((r) => {
      resolver = r;
    });
    const terminar = (desperto: boolean) => {
      if (acabada) return;
      acabada = true;
      clearTimeout(tope);
      clearTimeout(pausa);
      vuelta = null;
      control.abort();
      poner({ estado: desperto ? 'despierto' : 'sinRespuesta', esperandoDesde: null });
      resolver(desperto);
    };
    const tope = setTimeout(() => terminar(false), ESPERA_MAXIMA_MS);
    const intentar = (intento: number) => {
      preguntar(control.signal).then(
        () => terminar(true),
        () => {
          if (acabada) return;
          const ultima = PAUSAS_ENTRE_PREGUNTAS_MS.length - 1;
          pausa = setTimeout(
            () => intentar(intento + 1),
            PAUSAS_ENTRE_PREGUNTAS_MS[Math.min(intento, ultima)],
          );
        },
      );
    };
    const nueva = { promesa, terminar };
    vuelta = nueva;
    poner({ estado: 'conectando' });
    intentar(0);
    return nueva;
  }

  const despertar: Conexion['despertar'] = (preguntar) => (vuelta ?? empezarVuelta(preguntar)).promesa;

  return {
    leer: () => foto,
    suscribir: (avisar) => {
      oyentes.add(avisar);
      return () => void oyentes.delete(avisar);
    },
    dormida: () =>
      vuelta !== null ||
      ultimaRespuestaEn === null ||
      ahora() - ultimaRespuestaEn > INACTIVIDAD_SERVIDOR_DORMIDO_MS,
    respondio: (en = ahora()) => {
      ultimaRespuestaEn = en;
      if (vuelta) vuelta.terminar(true);
      else poner({ estado: 'despierto', esperandoDesde: null });
    },
    perdida: () => {
      ultimaRespuestaEn = null;
    },
    despertar,
    esperar: (preguntar) => {
      const promesa = despertar(preguntar);
      if (foto.esperandoDesde === null) poner({ esperandoDesde: ahora() });
      return promesa;
    },
  };
}

/** La de toda la app. */
export const conexionDeLaApp = crearConexion();
