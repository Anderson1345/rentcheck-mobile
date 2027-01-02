// La cola «Hoy te toca» del Inicio: qué tareas salen, en qué orden y con qué texto. Las cantidades, el monto en
// mora y los destinos de contratos son los del Panel del servidor; aquí solo se arma la fila.
import type { Href } from 'expo-router';

import type { PanelArrendador } from '../api/panel';
import { type MosaicoParaHoy, mosaicosParaHoy, plural } from '../panel/presentacion';
import { rutaAcuerdo } from '../componentes/v6/acuerdos/rutas';
import { rutaCompartido } from '../componentes/v6/reparto/rutas';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { formatearFechaLarga } from '../utilidades/fechas';

/** Cobrarle a una persona (el mensaje de un contrato). */
export const rutaCobrar = (contratoId: string): Href =>
  ({ pathname: '/cobrar', params: { contratoId } }) as Href;

export type ClaveTarea =
  | MosaicoParaHoy['clave']
  | 'cobrar'
  | 'decidir'
  | 'desacuerdos'
  | 'reclamos'
  | 'partes'
  | 'servicios'
  | 'cuotas'
  | 'acuerdos'
  | 'cobros'
  // Del portal (delPortal.ts).
  | 'visitas'
  | 'preguntas'
  | 'sigueLibre'
  | 'enRevision';

export interface Tarea {
  clave: ClaveTarea;
  /** Las que van una por una: a cuál lleva cada una. */
  id?: string;
  /** Cómo se dice cuando es lo primero de hoy, con el nombre de esa persona o el lugar. */
  alFrente?: {
    contratoId: string;
    lugar: string;
    /** `null`: no se sabe el nombre, y un lugar no propone ni opina. */
    decir: (quien: string | null) => { titulo: string; bajada?: string };
  };
  /** Cómo se dice cuando es lo primero, si ya lo trae la tarea. */
  escena?: { titulo: string; bajada: string; boton?: string };
  titulo: string;
  detalle: string | null;
  /** «Hay 2 urgentes» (solo arreglos). */
  urgentes: string | null;
  destino: Href;
}

const ORDEN: readonly ClaveTarea[] = [
  // Tiene hora: no da espera.
  'visitas',
  'comprobantes',
  // Lo que alguien dijo y espera respuesta.
  'desacuerdos',
  'reclamos',
  'partes',
  'servicios',
  'cuotas',
  'acuerdos',
  'cobros',
  'preguntas',
  'cobrar',
  'solicitudes',
  'sigueLibre',
  'enRevision',
  'terminaciones',
  'incrementos',
  'decidir',
  'porVencer',
];

function textosDe({ clave, cantidad, texto }: MosaicoParaHoy): Pick<Tarea, 'titulo' | 'detalle'> {
  switch (clave) {
    case 'comprobantes':
      return { titulo: `Revisar ${cantidad} ${plural(cantidad, 'pago', 'pagos')}`, detalle: null };
    case 'solicitudes':
      return { titulo: `Ver ${cantidad} ${plural(cantidad, 'arreglo', 'arreglos')}`, detalle: null };
    case 'incrementos':
      return {
        titulo: `Subir ${cantidad} ${plural(cantidad, 'arriendo', 'arriendos')}`,
        detalle: 'Ya pasaron 12 meses',
      };
    case 'porVencer':
      return {
        titulo: `${cantidad} ${plural(cantidad, 'contrato termina', 'contratos terminan')} pronto`,
        detalle: 'En los próximos 30 días',
      };
    default:
      return { titulo: `${cantidad} ${texto}`, detalle: null };
  }
}

function sinRepetir(
  pendientes: PanelArrendador['pendientes'],
  enDecidir: ReadonlySet<string>,
): PanelArrendador['pendientes'] {
  const { cantidad, contratos } = pendientes.contratos_por_vencer;
  const quedan = contratos.filter((x) => !enDecidir.has(x.contrato_id));
  // El Panel nombra hasta cinco: si todos esos están en «Decidir» y ahí caben los demás, son los mismos.
  const sonLosMismos = contratos.length > 0 && quedan.length === 0 && enDecidir.size >= cantidad;
  return {
    ...pendientes,
    contratos_por_vencer: {
      cantidad: sonLosMismos ? 0 : cantidad - (contratos.length - quedan.length),
      contratos: quedan,
    },
  };
}

/** Con uno solo, directo a esa cosa; con varios, a Pagos, donde están todos. */
function deLista<T>(
  lista: { cantidad: number; elementos: readonly T[] } | undefined,
  tarea: (cantidad: number) => Pick<Tarea, 'clave' | 'titulo' | 'detalle'>,
  ruta: (elemento: T) => Href,
): Tarea[] {
  if (!lista || lista.cantidad === 0) return [];
  const unico = lista.cantidad === 1 ? lista.elementos[0] : undefined;
  return [
    {
      ...tarea(lista.cantidad),
      urgentes: null,
      destino: unico ? ruta(unico) : { pathname: '/pagos-arrendador' },
    },
  ];
}

/** Lo que alguien dijo y espera respuesta. Un servidor de antes no lo manda. */
function porResponder(p: PanelArrendador['pendientes']): Tarea[] {
  return [
    ...deLista(
      p.desacuerdos_abiertos,
      (n) => ({
        clave: 'desacuerdos',
        titulo: `Aclarar ${n} ${plural(n, 'desacuerdo', 'desacuerdos')}`,
        detalle: 'Hay dos versiones',
      }),
      (d) =>
        (d.pago_id
          ? { pathname: '/pago/[id]', params: { id: d.pago_id } }
          : { pathname: '/contrato/[id]/saldo', params: { id: d.contrato_id } }) as unknown as Href,
    ),
    ...deLista(
      p.reclamos_de_partes,
      (n) => ({
        clave: 'reclamos',
        titulo: `Responder ${n} ${plural(n, 'reclamo', 'reclamos')}`,
        detalle: 'De un recibo que se reparte',
      }),
      (r) => rutaCompartido(r.factura_id, 'reclamo', { reclamoId: r.reclamo_id }),
    ),
    ...deLista(
      p.partes_por_confirmar,
      (n) => ({
        clave: 'partes',
        titulo: `Confirmar ${n} ${plural(n, 'parte', 'partes')} de un recibo`,
        detalle: 'Mira si la plata te llegó',
      }),
      (x) => rutaCompartido(x.factura_id, 'parte', { contratoId: x.contrato_id }),
    ),
    ...deLista(
      p.servicios_por_confirmar,
      (n) => ({
        clave: 'servicios',
        titulo: `Confirmar ${n} ${plural(n, 'servicio', 'servicios')}`,
        detalle: 'Dicen que ya se pagó, sin comprobante',
      }),
      (s) =>
        ({
          pathname: '/contrato/[id]/servicio',
          params: { id: s.contrato_id, servicio: s.servicio, mes: s.mes },
        }) as unknown as Href,
    ),
  ];
}

type DelContrato = { contrato_id: string; unidad: string };
const alFrente = (
  x: DelContrato,
  decir: NonNullable<Tarea['alFrente']>['decir'],
): NonNullable<Tarea['alFrente']> => ({ contratoId: x.contrato_id, lugar: x.unidad, decir });

/** Una por contrato: la más vieja es la que se paga primero. */
function cuotasVencidas({ pendientes, morosos }: Pick<PanelArrendador, 'pendientes' | 'morosos'>): Tarea[] {
  const lista = pendientes.cuotas_vencidas;
  const porContrato = new Map<string, NonNullable<typeof lista>['elementos']>();
  for (const c of lista?.elementos ?? []) {
    porContrato.set(c.contrato_id, [...(porContrato.get(c.contrato_id) ?? []), c]);
  }
  return [...porContrato.values()].map((suyas) => {
    const primera = suyas.reduce((a, b) => (b.numero < a.numero ? b : a));
    const n = suyas.length;
    const falta = `Faltan ${centavosAPesosTexto(primera.falta_centavos)}`;
    return {
      clave: 'cuotas',
      id: primera.contrato_id,
      titulo: `Cobrar ${n === 1 ? `la cuota ${primera.numero}` : `${n} cuotas`}, ${primera.unidad}`,
      detalle: n === 1 ? falta : `De la cuota ${primera.numero} faltan ${centavosAPesosTexto(primera.falta_centavos)}`,
      urgentes: null,
      // Una cuota de solo un arreglo o del saldo de antes no pone en mora, y Cobrar no trae a esa persona.
      destino: morosos.some((m) => m.contrato_id === primera.contrato_id)
        ? rutaCobrar(primera.contrato_id)
        : rutaAcuerdo({ rol: 'arrendador', contratoId: primera.contrato_id }, primera.acuerdo_id),
      alFrente: alFrente(primera, (quien) =>
        n === 1
          ? {
              titulo: `La cuota ${primera.numero}${quien ? ` de ${quien}` : ''} está vencida`,
              bajada: `${falta}. Era hasta el ${formatearFechaLarga(primera.vence)}`,
            }
          : { titulo: quien ? `${quien} tiene ${n} cuotas vencidas` : `Hay ${n} cuotas vencidas`, bajada: `Empieza por la ${primera.numero}` },
      ),
    };
  });
}

const acuerdosPorResponder = (lista: PanelArrendador['pendientes']['acuerdos_por_responder']): Tarea[] =>
  (lista?.elementos ?? []).map((a) => {
    const terminar = a.que === 'TERMINAR';
    return {
      clave: 'acuerdos',
      id: a.acuerdo_id,
      titulo: `${terminar ? 'Terminar un acuerdo' : 'Un acuerdo de pago'}, ${a.unidad}`,
      detalle: 'Espera tu respuesta',
      urgentes: null,
      destino: rutaAcuerdo({ rol: 'arrendador', contratoId: a.contrato_id }, a.acuerdo_id),
      alFrente: alFrente(a, (quien) => ({
        titulo: terminar
          ? quien
            ? `${quien} quiere terminar el acuerdo`
            : 'Quieren terminar el acuerdo de pago'
          : quien
            ? `${quien} te propuso un acuerdo de pago`
            : 'Te proponen un acuerdo de pago',
        bajada: 'Espera tu respuesta',
      })),
    };
  });

const cobrosPorResponder = (lista: PanelArrendador['pendientes']['cobros_por_responder']): Tarea[] =>
  (lista?.elementos ?? []).map((c) => {
    const valor = centavosAPesosTexto(c.valor_centavos);
    const quitar = c.que === 'QUITAR_DESCUENTO';
    const paga = c.sentido === 'LO_PAGA_EL_INQUILINO';
    return {
      clave: 'cobros',
      id: c.cobro_id,
      titulo: `${quitar ? 'Quitar un descuento' : paga ? 'Quién paga un arreglo' : 'Un descuento'}, ${c.unidad}`,
      detalle: `${valor}. Espera tu respuesta`,
      urgentes: null,
      destino: {
        pathname: '/mantenimiento/[id]/cobro',
        params: { id: c.solicitud_id, cobroId: c.cobro_id },
      } as unknown as Href,
      alFrente: alFrente(c, (quien) => ({
        titulo: quitar
          ? quien
            ? `${quien} pide quitar un descuento`
            : 'Te piden quitar un descuento'
          : paga
            ? quien
              ? `${quien} propone pagar un arreglo`
              : 'Te proponen pagar un arreglo'
            : quien
              ? `${quien} te pide un descuento`
              : 'Te piden un descuento',
        bajada: `${valor}, por un arreglo`,
      })),
    };
  });

/**
 * Solo las tareas con cantidad mayor que 0, en el orden del diseño. `enDecidir`: los contratos que ya salen en «Decidir
 * si siguen»; no se repiten en «terminan pronto».
 */
export function colaDeTareas(
  panel: Pick<PanelArrendador, 'pendientes' | 'mora' | 'morosos'>,
  enDecidir: ReadonlySet<string> = new Set(),
  delPortal: readonly Tarea[] = [],
): Tarea[] {
  const { mora, morosos } = panel;
  const pendientes = sinRepetir(panel.pendientes, enDecidir);
  const tareas: Tarea[] = mosaicosParaHoy(pendientes).map((m) => {
    const urgentes = m.clave === 'solicitudes' ? pendientes.solicitudes_abiertas.urgentes : 0;
    return {
      clave: m.clave,
      ...textosDe(m),
      urgentes: urgentes > 0 ? `Hay ${urgentes} ${plural(urgentes, 'urgente', 'urgentes')}` : null,
      destino: m.destino,
    };
  });
  tareas.push(
    ...delPortal,
    ...porResponder(pendientes),
    ...cuotasVencidas({ pendientes, morosos }),
    ...acuerdosPorResponder(pendientes.acuerdos_por_responder),
    ...cobrosPorResponder(pendientes.cobros_por_responder),
  );
  const decidir = pendientes.contratos_por_decidir;
  if (decidir && decidir.cantidad > 0) {
    tareas.push({
      clave: 'decidir',
      titulo: `Decidir si ${plural(decidir.cantidad, 'sigue', 'siguen')} ${decidir.cantidad} ${plural(decidir.cantidad, 'contrato', 'contratos')}`,
      detalle: decidir.fecha_limite_mas_cercana
        ? `Tienes hasta el ${formatearFechaLarga(decidir.fecha_limite_mas_cercana)}`
        : 'Están cerca de terminar',
      urgentes: null,
      destino: '/por-decidir' as unknown as Href,
    });
  }
  if (mora.contratos > 0) {
    // Con un solo contrato atrasado, directo a su mensaje; con varios, a Pagos, donde van de primeros.
    const unico = mora.contratos === 1 ? morosos[0]?.contrato_id : undefined;
    tareas.push({
      clave: 'cobrar',
      titulo: `Cobrar ${mora.contratos} ${plural(mora.contratos, 'arriendo', 'arriendos')}`,
      detalle: `Te deben ${centavosAPesosTexto(mora.total_centavos)}`,
      urgentes: null,
      destino: unico ? rutaCobrar(unico) : { pathname: '/pagos-arrendador' },
    });
  }
  return tareas.sort((a, b) => ORDEN.indexOf(a.clave) - ORDEN.indexOf(b.clave));
}
