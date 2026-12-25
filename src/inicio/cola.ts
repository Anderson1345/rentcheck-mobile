// La cola «Hoy te toca» del Inicio: qué tareas salen, en qué orden y con qué texto. Las cantidades, el monto en
// mora y los destinos de contratos son los del Panel del servidor; aquí solo se arma la fila.
import type { Href } from 'expo-router';

import type { PanelArrendador } from '../api/panel';
import { type MosaicoParaHoy, mosaicosParaHoy, plural } from '../panel/presentacion';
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
  | 'servicios';

export interface Tarea {
  clave: ClaveTarea;
  titulo: string;
  detalle: string | null;
  /** «Hay 2 urgentes» (solo arreglos). */
  urgentes: string | null;
  destino: Href;
}

const ORDEN: readonly ClaveTarea[] = [
  'comprobantes',
  // Lo que alguien dijo y espera respuesta.
  'desacuerdos',
  'reclamos',
  'partes',
  'servicios',
  'cobrar',
  'solicitudes',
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
  return {
    ...pendientes,
    contratos_por_vencer: {
      cantidad: cantidad - (contratos.length - quedan.length),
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

/**
 * Solo las tareas con cantidad mayor que 0, en el orden del diseño. `enDecidir`: los contratos que ya salen en «Decidir
 * si siguen»; no se repiten en «terminan pronto».
 */
export function colaDeTareas(
  panel: Pick<PanelArrendador, 'pendientes' | 'mora' | 'morosos'>,
  enDecidir: ReadonlySet<string> = new Set(),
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
  tareas.push(...porResponder(pendientes));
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
