// Lo primero de hoy, como escena: qué dibujo, qué pasa y qué botón. La tarea y su orden son los de la cola; las
// cantidades, las fechas y los lugares, los del Panel. Los nombres salen de lo que ya está en memoria: si no están, se
// dice el lugar.
import type { Href } from 'expo-router';

import type { ContratoResumen } from '../api/contratos';
import type { PagoRespuesta } from '../api/pagos';
import type { PanelArrendador } from '../api/panel';
import type { NombreEscena } from '../componentes/v6/dibujos';
import { diaYMes } from '../componentes/v6/inquilino/formato';
import { deLoQueCubre } from '../pagos/situacion';
import { primerNombre } from '../pagos/presentacion';
import { nombreDelMes, plural } from '../panel/presentacion';
import { textoReclamo } from '../servicios/reparto';
import { textoServicio } from '../servicios/textos';
import { centavosAPesosTexto } from '../utilidades/dinero';
import type { ClaveTarea, Tarea } from './cola';

export interface Momento {
  escena: NombreEscena;
  titulo: string;
  bajada?: string;
  boton?: { titulo: string; destino: Href };
}

export interface EnMemoria {
  /** Los pagos por revisar, cuando ya llegaron. */
  porRevisar?: readonly PagoRespuesta[];
  contratos?: readonly Pick<ContratoResumen, 'id' | 'inquilino'>[];
  /** Qué se dañó, de los arreglos urgentes que se conozcan. */
  urgentes?: readonly string[];
}

export const ESCENA_DE_TAREA: Record<ClaveTarea, NombreEscena> = {
  comprobantes: 'pago',
  desacuerdos: 'versiones',
  reclamos: 'servicios',
  partes: 'servicios',
  servicios: 'servicios',
  cuotas: 'cobrar',
  acuerdos: 'decidir',
  cobros: 'arreglo',
  visitas: 'libre',
  preguntas: 'libre',
  sigueLibre: 'libre',
  enRevision: 'versiones',
  cobrar: 'cobrar',
  solicitudes: 'arreglo',
  terminaciones: 'salida',
  incrementos: 'decidir',
  decidir: 'decidir',
  porVencer: 'decidir',
};

const BOTON: Record<ClaveTarea, string> = {
  comprobantes: 'Revisar',
  desacuerdos: 'Aclararlo',
  reclamos: 'Responder',
  partes: 'Ver si llegó',
  servicios: 'Confirmar',
  cuotas: 'Cobrar',
  acuerdos: 'Responder',
  cobros: 'Responder',
  visitas: 'Ver la visita',
  preguntas: 'Responder',
  sigueLibre: 'Responder',
  enRevision: 'Verlo',
  cobrar: 'Ver a quién cobrar',
  solicitudes: 'Ver los arreglos',
  terminaciones: 'Responder',
  incrementos: 'Decidir',
  decidir: 'Decidir',
  porVencer: 'Decidir',
};

/** «De Andrés y Natalia»; con más de dos, «De Andrés, Natalia y 1 más». */
export function deQuienes(nombres: readonly string[]): string | undefined {
  const unicos = [...new Set(nombres.filter(Boolean))];
  if (unicos.length === 0) return undefined;
  if (unicos.length <= 2) return `De ${unicos.join(' y ')}`;
  return `De ${unicos[0]}, ${unicos[1]} y ${unicos.length - 2} más`;
}

const abrirPago = (id: string) => ({ pathname: '/pago/[id]', params: { id } }) as Href;

const suma = (valor: number, mes: string) => `${centavosAPesosTexto(valor)}, de ${nombreDelMes(mes)}`;

export function momentoDe(
  tarea: Tarea | undefined,
  panel: Pick<PanelArrendador, 'pendientes' | 'mora' | 'morosos'>,
  { porRevisar = [], contratos = [], urgentes = [] }: EnMemoria = {},
): Momento {
  if (tarea === undefined) {
    return {
      escena: 'calma',
      titulo: 'No tienes nada pendiente',
      bajada: 'Te avisamos cuando alguien pague o pida un arreglo.',
    };
  }
  const p = panel.pendientes;
  const quien = (contratoId: string): string | null => {
    const nombre =
      contratos.find((c) => c.id === contratoId)?.inquilino.nombre ??
      panel.morosos.find((m) => m.contrato_id === contratoId)?.inquilino?.nombre;
    return nombre ? primerNombre(nombre) : null;
  };
  /** Sin el nombre a la mano, dónde es. */
  const en = (nombre: string | null, lugar: string, texto?: string) =>
    nombre ? texto : [lugar, texto].filter(Boolean).join('. ');
  const con = (titulo: string, bajada?: string, cambio: Partial<Momento['boton']> = {}): Momento => ({
    escena: ESCENA_DE_TAREA[tarea.clave],
    titulo,
    bajada,
    boton: { titulo: BOTON[tarea.clave], destino: tarea.destino, ...cambio },
  });

  switch (tarea.clave) {
    case 'comprobantes': {
      const n = p.comprobantes_por_validar;
      const primero = porRevisar.at(0);
      const destino = primero ? abrirPago(primero.id) : tarea.destino;
      const quienes = porRevisar.map((x) => primerNombre(x.contrato.inquilino.nombre));
      if (n === 1 && primero?.medio === 'EFECTIVO' && quienes[0]) {
        return {
          escena: 'efectivo',
          titulo: `¿${quienes[0]} te pagó en efectivo?`,
          bajada: `Dice que te dio ${centavosAPesosTexto(primero.monto_centavos)} ${deLoQueCubre(primero)}`,
          boton: { titulo: 'Responder', destino },
        };
      }
      return con(`${n} ${plural(n, 'pago', 'pagos')} por revisar`, deQuienes(quienes), { destino });
    }
    case 'desacuerdos': {
      const uno = p.desacuerdos_abiertos?.cantidad === 1 ? p.desacuerdos_abiertos.elementos.at(0) : undefined;
      if (!uno) return con(`En ${p.desacuerdos_abiertos?.cantidad ?? 0} pagos no coinciden`, 'Hay dos versiones de cada uno');
      const nombre = quien(uno.contrato_id);
      return con(
        uno.pago_id ? 'Hay dos versiones de un pago' : 'Hay dos versiones del saldo de antes',
        nombre ? `${nombre} y tú no coinciden` : uno.unidad,
      );
    }
    case 'reclamos': {
      const uno = p.reclamos_de_partes?.cantidad === 1 ? p.reclamos_de_partes.elementos.at(0) : undefined;
      if (!uno) return con(`${p.reclamos_de_partes?.cantidad ?? 0} reclamos por un recibo que se reparte`);
      const nombre = quien(uno.contrato_id);
      return con(
        `${nombre ? `${nombre} no está` : 'No están'} de acuerdo con su parte ${textoServicio(uno.servicio).de}`,
        en(nombre, uno.unidad, textoReclamo(uno.motivo)),
      );
    }
    case 'partes': {
      const uno = p.partes_por_confirmar?.cantidad === 1 ? p.partes_por_confirmar.elementos.at(0) : undefined;
      if (!uno) return con(`${p.partes_por_confirmar?.cantidad ?? 0} partes de un recibo por confirmar`, 'Mira si la plata te llegó');
      const nombre = quien(uno.contrato_id);
      return con(
        `${nombre ? `${nombre} dice que te dio` : 'Dicen que te dieron'} su parte ${textoServicio(uno.servicio).de}`,
        en(nombre, uno.unidad, suma(uno.dicho_centavos, uno.mes)),
      );
    }
    case 'servicios': {
      const uno = p.servicios_por_confirmar?.cantidad === 1 ? p.servicios_por_confirmar.elementos.at(0) : undefined;
      if (!uno) return con(`${p.servicios_por_confirmar?.cantidad ?? 0} servicios por confirmar`, 'Dicen que ya se pagaron, sin comprobante');
      const nombre = quien(uno.contrato_id);
      return con(
        `${nombre ? `${nombre} dice que pagó` : 'Dicen que pagaron'} ${textoServicio(uno.servicio).con}`,
        en(nombre, uno.unidad, suma(uno.valor_centavos, uno.mes)),
      );
    }
    case 'cuotas':
    case 'acuerdos':
    case 'cobros': {
      const { alFrente } = tarea;
      if (!alFrente) return con(tarea.titulo, tarea.detalle ?? undefined);
      const nombre = quien(alFrente.contratoId);
      const { titulo, bajada } = alFrente.decir(nombre);
      return con(titulo, en(nombre, alFrente.lugar, bajada));
    }
    case 'cobrar': {
      const n = panel.mora.contratos;
      const uno = n === 1 ? panel.morosos.at(0) : undefined;
      if (!uno) return con(`${n} ${plural(n, 'persona te debe', 'personas te deben')}`);
      const nombre = primerNombre(uno.inquilino?.nombre ?? '') || uno.unidad.nombre;
      return con(`${nombre} te debe ${uno.periodos} ${plural(uno.periodos, 'mes', 'meses')}`, undefined, {
        titulo: 'Cobrar',
      });
    }
    case 'solicitudes': {
      const { total, urgentes: n } = p.solicitudes_abiertas;
      if (n === 1) return con('Hay un arreglo urgente', urgentes.at(0));
      if (n > 1) return con(`Hay ${n} arreglos urgentes`, urgentes.at(0));
      return con(total === 1 ? 'Hay un arreglo pendiente' : `Hay ${total} arreglos pendientes`);
    }
    case 'terminaciones': {
      const { cantidad, contratos: cuales } = p.terminaciones_por_confirmar;
      const uno = cantidad === 1 ? cuales.at(0) : undefined;
      if (!uno) return con(`${cantidad} personas quieren irse antes`);
      const nombre = quien(uno.contrato_id);
      return con(`${nombre || 'Alguien'} quiere irse antes`, nombre ? undefined : `${uno.unidad}, ${uno.inmueble}`);
    }
    case 'incrementos': {
      const n = p.incrementos_disponibles.cantidad;
      return con(n === 1 ? 'Ya puedes subir un arriendo' : `Ya puedes subir ${n} arriendos`, 'Pasaron 12 meses');
    }
    case 'decidir': {
      const { cantidad: n = 0, fecha_limite_mas_cercana: limite = null } = p.contratos_por_decidir ?? {};
      return con(
        `${n} ${plural(n, 'contrato termina', 'contratos terminan')} pronto`,
        limite ? `Decide antes del ${diaYMes(limite)}` : undefined,
      );
    }
    case 'visitas':
    case 'preguntas':
    case 'sigueLibre':
    case 'enRevision':
    case 'porVencer':
      return con(
        tarea.escena?.titulo ?? tarea.titulo,
        tarea.escena?.bajada ?? tarea.detalle ?? undefined,
        tarea.escena?.boton ? { titulo: tarea.escena.boton } : {},
      );
  }
}

/** Las tareas que ya tienen su puerta en el Inicio. */
const CON_PUERTA: ReadonlySet<ClaveTarea> = new Set(['cobrar', 'solicitudes', 'decidir']);

/** Las que no caben ni en la escena ni en una puerta. */
export const tareasSinLugar = (cola: readonly Tarea[]): Tarea[] =>
  cola.slice(1).filter((t) => !CON_PUERTA.has(t.clave));
