// Si el servidor está despierto, uno solo para toda la app. Render gratis lo duerme tras 15 min sin tráfico y, mientras
// despierta (cerca de un minuto), contesta su borde: 429, 502, 503 o 504. Aquí una sola petición pregunta si ya
// despertó y las demás esperan. Quién pregunta y cómo lo pone cliente.ts.

/** Render duerme el servicio tras 15 min sin tráfico; con más de 10 min sin respuesta se asume dormido. */
export const INACTIVIDAD_SERVIDOR_DORMIDO_MS = 10 * 60_000;
/** Lo que se espera entre una pregunta y la siguiente; la última se repite. */
export const PAUSAS_ENTRE_PREGUNTAS_MS = [5_000, 10_000, 15_000, 20_000, 25_000] as const;
/** Pasado esto se deja de esperar y se le dice a la persona. */
export const ESPERA_MAXIMA_MS = 2 * 60_000;
/** Con tantas preguntas seguidas que ni salieron a la red, lo que falta es internet y no el servidor. */
export const FALLAS_DE_RED_SEGUIDAS = 2;

/** La red rechazó la pregunta. No es esto un tiempo agotado ni una respuesta del borde. */
export class FallaDeRed extends Error {}

export type EstadoConexion = 'despierto' | 'conectando' | 'sinRespuesta';

export interface FotoConexion {
  estado: EstadoConexion;
  /** Desde cuándo espera la petición que más lleva esperando; null si nadie espera. */
  esperandoDesde: number | null;
  /** Las últimas preguntas ni salieron a la red. */
  sinInternet: boolean;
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
  /** «Probar otra vez»: pregunta ya, sin esperar la pausa, y vuelve a contar desde cero. */
  insistir: () => void;
  /** Igual que `despertar`, pero alguien espera el resultado: es lo que se le muestra a la persona. */
  esperar: (preguntar: (senal: AbortSignal) => Promise<unknown>) => Promise<boolean>;
}

interface Vuelta {
  promesa: Promise<boolean>;
  terminar: (desperto: boolean) => void;
  insistir: () => void;
}

const ultima = PAUSAS_ENTRE_PREGUNTAS_MS.length - 1;

export function crearConexion(ahora: () => number = () => Date.now()): Conexion {
  let foto: FotoConexion = { estado: 'despierto', esperandoDesde: null, sinInternet: false };
  let ultimaRespuestaEn: number | null = null;
  let vuelta: Vuelta | null = null;
  let fallasDeRed = 0;
  /** Sin internet se sigue preguntando después de la espera máxima, aunque ya nadie espere. */
  let otraVuelta: ReturnType<typeof setTimeout> | undefined;
  const oyentes = new Set<() => void>();

  function poner(cambio: Partial<FotoConexion>) {
    const nueva = { ...foto, ...cambio };
    if (
      nueva.estado === foto.estado &&
      nueva.esperandoDesde === foto.esperandoDesde &&
      nueva.sinInternet === foto.sinInternet
    )
      return;
    foto = nueva;
    for (const avisar of [...oyentes]) avisar();
  }

  function empezarVuelta(preguntar: (senal: AbortSignal) => Promise<unknown>): Vuelta {
    clearTimeout(otraVuelta);
    const control = new AbortController();
    let acabada = false;
    let intento = 0;
    let pausa: ReturnType<typeof setTimeout> | undefined;
    let tope: ReturnType<typeof setTimeout> | undefined;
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
      if (desperto) fallasDeRed = 0;
      else if (foto.sinInternet) {
        otraVuelta = setTimeout(() => void despertar(preguntar), PAUSAS_ENTRE_PREGUNTAS_MS[ultima]);
      }
      poner({
        estado: desperto ? 'despierto' : 'sinRespuesta',
        esperandoDesde: null,
        sinInternet: !desperto && foto.sinInternet,
      });
      resolver(desperto);
    };
    const desdeCero = () => {
      intento = 0;
      clearTimeout(tope);
      tope = setTimeout(() => terminar(false), ESPERA_MAXIMA_MS);
    };
    const anotarFalla = (causa: unknown) => {
      fallasDeRed = causa instanceof FallaDeRed ? fallasDeRed + 1 : 0;
      if (fallasDeRed >= FALLAS_DE_RED_SEGUIDAS) poner({ sinInternet: true });
      else if (fallasDeRed === 0 && foto.sinInternet) {
        // Volvió la red: los 2 minutos son para que despierte el servidor y empiezan aquí.
        desdeCero();
        poner({ sinInternet: false });
      }
    };
    const intentar = () => {
      pausa = undefined;
      preguntar(control.signal).then(
        () => terminar(true),
        (causa: unknown) => {
          if (acabada) return;
          anotarFalla(causa);
          pausa = setTimeout(intentar, PAUSAS_ENTRE_PREGUNTAS_MS[Math.min(intento, ultima)]);
          intento += 1;
        },
      );
    };
    const insistir = () => {
      desdeCero();
      // Si hay una pregunta en camino, esa sirve.
      if (pausa === undefined) return;
      clearTimeout(pausa);
      intentar();
    };
    const nueva = { promesa, terminar, insistir };
    vuelta = nueva;
    desdeCero();
    poner({ estado: 'conectando' });
    intentar();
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
      clearTimeout(otraVuelta);
      fallasDeRed = 0;
      if (vuelta) vuelta.terminar(true);
      else poner({ estado: 'despierto', esperandoDesde: null, sinInternet: false });
    },
    perdida: () => {
      ultimaRespuestaEn = null;
    },
    despertar,
    insistir: () => {
      fallasDeRed = 0;
      poner({ sinInternet: false });
      vuelta?.insistir();
    },
    esperar: (preguntar) => {
      const promesa = despertar(preguntar);
      if (foto.esperandoDesde === null) poner({ esperandoDesde: ahora() });
      return promesa;
    },
  };
}

/** La de toda la app. */
export const conexionDeLaApp = crearConexion();
