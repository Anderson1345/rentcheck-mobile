// Cómo se dice un contrato en la v6. Solo da formato a lo que entrega el servidor.
import type { ContratoDetalle, ContratoResumen } from '../api/contratos';
import { textoAcuerdo, yaExistia } from '../existente/reglas';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { diaDeNegocio, diasEntre, formatearFechaLarga } from '../utilidades/fechas';
import { formatearPorcentaje } from './acciones';
import { avanceContrato } from './lectura';
import { esPlantillaVivienda, type TipoPlantilla } from './plantilla';

/** «junio de 2027». */
export const mesYAnio = (fecha: string) =>
  formatearFechaLarga(fecha).split(' de ').slice(1).join(' de ');

/** Hasta cuándo va de verdad: si ya aceptaron terminarlo antes, hasta ese día. */
export const vaHasta = (c: Pick<ContratoDetalle, 'fecha_fin' | 'terminacion_anticipada'>): string =>
  (c.terminacion_anticipada?.estado === 'CONFIRMADA' ? c.terminacion_anticipada.fecha_efectiva : null) ??
  c.fecha_fin;

/** El renglón de un contrato terminado: la unidad, cómo terminó y si quedó debiendo. */
export function detalleDeContrato(
  c: Pick<ContratoResumen, 'estado' | 'estado_pago' | 'unidad' | 'fecha_fin'>,
): { texto: string; tono?: 'rojo' } {
  const fin =
    c.estado === 'CANCELADO'
      ? 'Cancelado'
      : c.estado === 'TERMINADO_ANTICIPADAMENTE'
        ? 'Terminó antes'
        : `Terminó en ${mesYAnio(c.fecha_fin)}`;
  const texto = `${c.unidad.nombre}. ${fin}`;
  return c.estado_pago === 'EN_MORA'
    ? { texto: `${texto}, con saldo vencido`, tono: 'rojo' }
    : { texto };
}

/** «El de Marta quedó a medias»; sin nombre todavía, «Tienes uno a medias». */
export function quedoAMedias(nombre: string | undefined): string {
  const primero = nombre?.trim().split(/\s+/)[0];
  return primero ? `El de ${primero} quedó a medias` : 'Tienes uno a medias';
}

/** Meses completos entre dos días calendario. */
function mesesEntre(desde: string, hasta: string): number {
  const [a, b] = [diaDeNegocio(desde), diaDeNegocio(hasta)].map((d) => d.split('-').map(Number));
  return (b[0] - a[0]) * 12 + (b[1] - a[1]) - (b[2] < a[2] ? 1 : 0);
}

/** «Faltan 6 meses», y en los últimos dos, en días. */
export function textoFalta(hoy: string, fin: string): string {
  const dias = Math.max(0, diasEntre(hoy, fin));
  if (dias === 0) return 'Termina hoy';
  if (dias === 1) return 'Falta 1 día';
  const meses = mesesEntre(hoy, fin);
  return meses >= 2 ? `Faltan ${meses} meses` : `Faltan ${dias} días`;
}

/** Días antes del final en los que se puede alargar (regla 15 del Contexto). Aquí solo se pinta: decide el servidor. */
const DIAS_PARA_ALARGAR = 90;

/** Cuánto va del contrato y desde dónde empieza el tramo en que se puede alargar, de 0 a 1. */
export function plazoDeContrato(inicio: string, fin: string, hoy: string) {
  const total = Math.max(1, diasEntre(inicio, fin));
  return {
    avance: avanceContrato(inicio, fin, hoy).fraccion,
    desdeAlargar: Math.max(0, 1 - DIAS_PARA_ALARGAR / total),
  };
}

/** El título del contrato, como en el documento que genera el servidor. */
export const TITULO_CONTRATO: Record<TipoPlantilla, string> = {
  VIVIENDA_URBANA_LEY_820: 'Contrato de arrendamiento de vivienda urbana',
  LOCAL_COMERCIAL: 'Contrato de arrendamiento de local comercial',
  PARQUEADERO: 'Contrato de arrendamiento de parqueadero',
};

export interface Clausula {
  nombre: string;
  texto: string;
}

/** Lo que se lee en la hoja. Lo que el portal del inquilino no trae (`undefined`) no sale. */
export type DatosDeLaHoja = Pick<
  ContratoDetalle,
  'canon_centavos' | 'dia_pago' | 'forma_pago' | 'fecha_inicio' | 'fecha_fin' | 'incrementos_ipc'
> &
  Partial<
    Pick<
      ContratoDetalle,
      'tipo_plantilla' | 'datos_fiador_o_poliza' | 'condicionesParticularesTexto'
    >
  > & {
    unidad: { nombre?: string };
    inquilino: Partial<ContratoDetalle['inquilino']> & { nombre: string };
    deposito_centavos?: number | null;
    datos_recaudo?: string | null;
    origen?: ContratoDetalle['origen'];
    acuerdo?: ContratoDetalle['acuerdo'];
  };

/**
 * Todos los datos del contrato, en el orden en que se leen. Lo que el servidor no da, no sale; `soloLoQueTrae` es
 * para el portal del inquilino, que no trae el respaldo ni las reglas: no se dice que no hay.
 */
export function clausulasDelContrato(
  c: DatosDeLaHoja,
  {
    arrendador,
    direccion,
    soloLoQueTrae = false,
  }: { arrendador?: string | null; direccion?: string | null; soloLoQueTrae?: boolean },
): Clausula[] {
  const { nombre, cedula, telefono, correo } = c.inquilino;
  const existia = yaExistia(c);
  const acuerdo = existia ? textoAcuerdo(c.acuerdo) : null;
  const deposito =
    !(c.tipo_plantilla && esPlantillaVivienda(c.tipo_plantilla)) && c.deposito_centavos
      ? c.deposito_centavos
      : null;
  const quien = [
    cedula ? `con cédula ${cedula}` : null,
    telefono ? `celular ${telefono}` : null,
    correo ? `correo ${correo}` : null,
  ].filter(Boolean);
  const subidas = (c.incrementos_ipc ?? []).map((i) => {
    const porcentaje = formatearPorcentaje(i.porcentaje_ipc_aplicado);
    return `De ${centavosAPesosTexto(i.canon_anterior_centavos)} a ${centavosAPesosTexto(i.canon_nuevo_centavos)} desde el ${formatearFechaLarga(i.fecha_aplicacion)}${porcentaje ? ` (${porcentaje} %)` : ''}.`;
  });
  const clausulas: (Clausula | null)[] = [
    { nombre: 'Inmueble', texto: `${[c.unidad.nombre, direccion].filter(Boolean).join(', ')}.` },
    arrendador ? { nombre: 'Arrendador', texto: `${arrendador}.` } : null,
    { nombre: 'Arrendatario', texto: `${[nombre, ...quien].join(', ')}.` },
    {
      nombre: 'Arriendo',
      texto: `${centavosAPesosTexto(c.canon_centavos)} cada mes${c.dia_pago === undefined ? '' : `, a más tardar el día ${c.dia_pago}`}.`,
    },
    deposito === null ? null : { nombre: 'Depósito', texto: `${centavosAPesosTexto(deposito)}.` },
    c.forma_pago || c.datos_recaudo
      ? {
          nombre: 'Cómo se paga',
          texto: [c.forma_pago, c.datos_recaudo].filter(Boolean).join('\n'),
        }
      : null,
    {
      nombre: 'Duración',
      texto: `Del ${formatearFechaLarga(c.fecha_inicio)} al ${formatearFechaLarga(c.fecha_fin)}.`,
    },
    {
      nombre: subidas.length > 1 ? 'Subidas' : 'Última subida',
      texto: subidas.length > 0 ? subidas.join('\n') : 'Aún no ha tenido.',
    },
    acuerdo ? { nombre: 'Acuerdo', texto: `${acuerdo}.` } : null,
    // De un arriendo que ya existía solo se dice lo que se anotó: no hay plantilla.
    soloLoQueTrae || (existia && !c.datos_fiador_o_poliza)
      ? null
      : { nombre: 'Respaldo', texto: c.datos_fiador_o_poliza || 'Sin codeudor, fiador ni póliza.' },
    soloLoQueTrae || (existia && !c.condicionesParticularesTexto)
      ? null
      : {
          nombre: 'Reglas',
          texto: c.condicionesParticularesTexto || 'Las normales de la plantilla.',
        },
  ];
  return clausulas.filter((x): x is Clausula => x !== null);
}
