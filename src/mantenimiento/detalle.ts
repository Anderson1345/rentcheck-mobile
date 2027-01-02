// Lo que se cuenta de un arreglo por dentro, igual para los dos roles: la visita, lo que ha pasado y quién paga. Todo
// sale de lo que manda el servidor; aquí no se decide quién debe pagar ni quién causó el daño.
import type {
  CobroArreglo,
  DetalleArrendador,
  DetalleInquilino,
  FranjaVisita,
  RolArreglo,
  SeguimientoArreglo,
} from '../api/mantenimiento';
import type { NombreDibujo } from '../componentes/v6/dibujos';
import { diaYMes } from '../componentes/v6/inquilino/formato';
import { conMayuscula } from '../pagos/presentacion';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { diaDeLaSemana, diaDeNegocio } from '../utilidades/fechas';

export type DetalleArreglo = DetalleArrendador | DetalleInquilino;

/** Un servidor anterior no conoce notas, visitas ni cobros: la pantalla se queda en lo de siempre. */
export const conSeguimiento = (arreglo: DetalleArreglo) => Array.isArray(arreglo.seguimientos);

/** Dijeron que quedó y quien vive ahí no ha respondido. De los de antes de la etapa 4 no se sabe: no se pregunta. */
export const faltaSuRespuesta = (
  a: Pick<DetalleInquilino, 'estado' | 'resuelta_en' | 'respuesta_inquilino'>,
) => a.estado === 'RESUELTO' && Boolean(a.resuelta_en) && a.respuesta_inquilino === null;

export const MAXIMO_SEGUIMIENTOS = 20;

export const FRANJAS: readonly { clave: FranjaVisita | 'SIN'; etiqueta: string }[] = [
  { clave: 'MANANA', etiqueta: 'Mañana' },
  { clave: 'TARDE', etiqueta: 'Tarde' },
  { clave: 'SIN', etiqueta: 'No sé' },
];

const EN_LA: Record<FranjaVisita, string> = { MANANA: 'en la mañana', TARDE: 'en la tarde' };

/** «Jueves 29 de octubre, en la mañana». */
export function textoVisita(
  dia: string | null | undefined,
  franja: FranjaVisita | null | undefined,
): string | null {
  if (!dia) return null;
  const fecha = `${conMayuscula(diaDeLaSemana(dia))} ${diaYMes(dia)}`;
  return franja && EN_LA[franja] ? `${fecha}, ${EN_LA[franja]}` : fecha;
}

export const textoDias = (dias: number) =>
  dias === 0 ? 'El mismo día' : `${dias} ${dias === 1 ? 'día' : 'días'}`;

export const textoReabierto = (veces: number) =>
  veces === 1 ? 'Se volvió a abrir una vez' : `Se volvió a abrir ${veces} veces`;

/** Lo último que contó quien vive ahí al decir que sigue dañado. El servidor lo guarda entre las notas. */
export function loQueSigue(arreglo: DetalleArreglo): SeguimientoArreglo | null {
  if (arreglo.respuesta_inquilino !== 'SIGUE_DANADO' || !arreglo.respondida_en) return null;
  const cuando = Date.parse(arreglo.respondida_en);
  const cerca = (s: SeguimientoArreglo) =>
    s.autor === 'INQUILINO' && Math.abs(Date.parse(s.creado_en) - cuando) < 60_000;
  return (arreglo.seguimientos ?? []).filter(cerca).at(-1) ?? null;
}

// ---- Quién paga ----

export const cobroPropio = (cobro: CobroArreglo, rol: RolArreglo) =>
  (cobro.propuesto_por === 'ARRENDADOR') === (rol === 'arrendador');

/** Una propuesta sin responder, aceptada o perdonada: con ella el servidor no deja proponer otra. */
export const cobroVigente = (arreglo: DetalleArreglo): CobroArreglo | null =>
  arreglo.cobros?.find((c) => ['PROPUESTO', 'ACEPTADO', 'PERDONADO'].includes(c.estado)) ?? null;
/** Ya no falta nada porque quien arrienda perdonó lo que quedaba. */
export const sePerdono = (cobro: CobroArreglo): boolean =>
  cobro.estado === 'PERDONADO' || (cobro.pendiente_centavos === 0 && (cobro.perdonado_centavos ?? 0) > 0);

/** Lo que todavía se va a descontar. */
export const porDescontar = (cobro: CobroArreglo) => cobro.descuentos.filter((d) => !d.quitado);

/** «Pagar $90.000 del arreglo», «Descontarle $500.000 del arriendo»: lo que propone, dicho a quien mira. */
export function loQuePropone(cobro: CobroArreglo, rol: RolArreglo, otra: string): string {
  const valor = centavosAPesosTexto(cobro.valor_centavos);
  if (cobro.sentido === 'LO_PAGA_EL_INQUILINO') {
    return rol === 'arrendador'
      ? `Que ${otra} pague ${valor} del arreglo`
      : `Que pagues ${valor} del arreglo`;
  }
  return rol === 'arrendador'
    ? `Descontarle ${valor} del arriendo por lo que pagó`
    : `Que te descuente ${valor} del arriendo`;
}

/** Los dos aceptaron que ya no se descontara lo que faltaba. Los meses que quedan son los que ya pasaron. */
export const seQuitoLoQueFaltaba = (cobro: CobroArreglo) => cobro.descuentos.some((d) => d.quitado);
export const TEXTO_SE_QUITO = 'Se quitó lo que faltaba por descontar';

// ---- Lo que ha pasado ----

/** Cuándo se pidió y si fue idea de quien vive ahí. Sin el día en que lo pidió, solo se sabe cuándo se anotó. */
export function comoEmpezo(
  a: Pick<DetalleInquilino, 'pedida_por' | 'anotada_por' | 'pedida_el' | 'creado_en'>,
): { pedido: boolean; cuando: string } {
  const dePalabra = a.pedida_por === 'INQUILINO' && a.anotada_por === 'ARRENDADOR';
  return {
    pedido: a.pedida_por !== 'ARRENDADOR' && !(dePalabra && !a.pedida_el),
    cuando: a.pedida_el ?? a.creado_en,
  };
}

export interface HechoDelArreglo {
  clave: string;
  dibujo: NombreDibujo;
  /** Instante o día, para ordenar y decir la fecha. */
  cuando: string;
  que: string;
  texto?: string;
  /** La nota, foto o factura con archivo que se puede abrir. */
  archivo?: { seguimientoId: string; esFoto: boolean };
}

const DIBUJO_DE = {
  NOTA: 'cuaderno',
  FOTO: 'camara',
  FACTURA: 'factura',
} as const satisfies Record<SeguimientoArreglo['tipo'], NombreDibujo>;

function deSeguimiento(s: SeguimientoArreglo, rol: RolArreglo, otra: string): HechoDelArreglo {
  const mio = (s.autor === 'ARRENDADOR') === (rol === 'arrendador');
  const que = {
    NOTA: mio ? 'Escribiste una nota' : `${conMayuscula(otra)} escribió una nota`,
    FOTO: mio ? 'Agregaste una foto' : `${conMayuscula(otra)} agregó una foto`,
    FACTURA: mio ? 'Guardaste la factura' : `${conMayuscula(otra)} guardó la factura`,
  }[s.tipo] ?? (mio ? 'Agregaste algo' : `${conMayuscula(otra)} agregó algo`);
  // Quien vive ahí solo la ve si le proponen pagar: se dice donde se guarda.
  const reservada = s.tipo === 'FACTURA' && mio && rol === 'arrendador';
  return {
    clave: s.id,
    dibujo: DIBUJO_DE[s.tipo] ?? 'cuaderno',
    cuando: s.creado_en,
    que,
    texto:
      s.texto ?? (reservada ? `${conMayuscula(otra)} no la ve si no le propones pagar` : undefined),
    ...(s.archivo_tipo
      ? { archivo: { seguimientoId: s.id, esFoto: s.archivo_tipo === 'IMAGEN' } }
      : {}),
  };
}

function deCobro(c: CobroArreglo, rol: RolArreglo, otra: string): HechoDelArreglo[] {
  const mio = cobroPropio(c, rol);
  const valor = centavosAPesosTexto(c.valor_centavos);
  const pide =
    c.sentido === 'LO_PAGA_EL_INQUILINO'
      ? mio
        ? `Le propusiste pagar ${valor}`
        : `${conMayuscula(otra)} te propuso pagar ${valor}`
      : mio
        ? `Pediste que te descuente ${valor}`
        : `${conMayuscula(otra)} pidió que le descuentes ${valor}`;
  const propuesta: HechoDelArreglo = {
    clave: `${c.id}-propuesta`,
    dibujo: 'monedas',
    cuando: c.creado_en,
    que: pide,
    texto: c.motivo ?? undefined,
  };
  if (!c.cerrado_en || c.estado === 'PROPUESTO') return [propuesta];
  const acepto = mio ? `${conMayuscula(otra)} aceptó` : 'Aceptaste';
  const cierre = {
    ACEPTADO: acepto,
    // Perdonar lo que falta viene después de aceptarlo, en su propia fecha.
    PERDONADO: acepto,
    NO_ACEPTADO: mio ? `${conMayuscula(otra)} no estuvo de acuerdo` : 'No estuviste de acuerdo',
    RETIRADO: seQuitoLoQueFaltaba(c) ? 'Ya no se descuenta' : 'Se retiró',
  }[c.estado] ?? 'Se cerró';
  return [
    propuesta,
    { clave: `${c.id}-cierre`, dibujo: 'balanza', cuando: c.cerrado_en, que: cierre },
    ...(c.estado === 'PERDONADO' || c.perdonado_en
      ? [
          {
            clave: `${c.id}-perdonado`,
            dibujo: 'monedas',
            cuando: c.perdonado_en ?? c.cerrado_en,
            que: rol === 'arrendador' ? 'Perdonaste lo que faltaba' : `${conMayuscula(otra)} te perdonó lo que faltaba`,
            texto: c.perdonado_centavos ? centavosAPesosTexto(c.perdonado_centavos) : undefined,
          } as const,
        ]
      : []),
  ];
}

/** Todo lo que pasó, de lo más viejo a lo más nuevo. */
export function hechosDelArreglo(
  arreglo: DetalleArreglo,
  rol: RolArreglo,
  otra: string,
): HechoDelArreglo[] {
  // De palabra: siempre queda dicho quién lo escribió. Sin el día en que lo pidió, solo se sabe cuándo se anotó.
  const dePalabra = arreglo.pedida_por === 'INQUILINO' && arreglo.anotada_por === 'ARRENDADOR';
  const soloAnotado = !comoEmpezo(arreglo).pedido;
  const quien = rol === 'inquilino' ? null : otra;
  const pidio = soloAnotado
    ? rol === 'inquilino'
      ? `${conMayuscula(otra)} lo anotó`
      : 'Lo anotaste'
    : quien
      ? `${quien} lo pidió`
      : 'Lo pediste';
  const palabra = !dePalabra
    ? undefined
    : soloAnotado
      ? quien
        ? `${quien} lo pidió de palabra`
        : 'Lo pediste de palabra'
      : quien
        ? 'De palabra. Lo anotaste tú'
        : `De palabra. Lo anotó ${otra}`;
  const adjunto =
    arreglo.adjunto_tipo === 'IMAGEN'
      ? 'Con una foto'
      : arreglo.adjunto_tipo === 'VIDEO'
        ? 'Con un video'
        : undefined;
  const hechos: HechoDelArreglo[] = [
    {
      clave: 'pedido',
      dibujo: arreglo.adjunto_tipo ? 'camara' : soloAnotado ? 'lapiz' : 'chat',
      cuando: arreglo.pedida_el ?? arreglo.creado_en,
      que: pidio,
      texto: palabra ?? adjunto,
    },
    ...(arreglo.seguimientos ?? []).map((s) => deSeguimiento(s, rol, otra)),
    ...(arreglo.cobros ?? []).flatMap((c) => deCobro(c, rol, otra)),
    ...(arreglo.estado === 'RESUELTO' && arreglo.resuelta_en
      ? [
          {
            clave: 'listo',
            dibujo: 'calendario_ok',
            cuando: arreglo.resuelta_en,
            que: 'Quedó listo',
          } as const,
        ]
      : []),
    ...(arreglo.respuesta_inquilino && arreglo.respondida_en
      ? [
          {
            clave: 'respuesta',
            dibujo: arreglo.respuesta_inquilino === 'QUEDO_BIEN' ? 'medalla' : 'herramientas',
            cuando: arreglo.respondida_en,
            que: `${rol === 'inquilino' ? 'Dijiste' : `${conMayuscula(otra)} dijo`} que ${
              arreglo.respuesta_inquilino === 'QUEDO_BIEN' ? 'quedó bien' : 'sigue dañado'
            }`,
          } as const,
        ]
      : []),
  ];
  // Un día sin hora va antes que lo de ese mismo día; lo demás conserva el orden del servidor.
  const orden = (h: HechoDelArreglo) =>
    h.cuando.length === 10 ? `${h.cuando}T` : `${diaDeNegocio(h.cuando)}T${h.cuando}`;
  return hechos
    .map((h, i) => ({ h, i }))
    .sort((a, b) => orden(a.h).localeCompare(orden(b.h)) || a.i - b.i)
    .map(({ h }) => h);
}
