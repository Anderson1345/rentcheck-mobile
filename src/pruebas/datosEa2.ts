// Lo de la etapa 4 como lo responde el servidor: la cuenta con acuerdo, otros cobros y descuentos. Hoy es HOY_PRUEBAS
// (2 de octubre de 2026).
import type { Acuerdo, AcuerdosDelContrato, VistaPreviaAcuerdo } from '../api/acuerdos';
import { ErrorApi } from '../api/cliente';
import { sumarMeses } from '../contratos/fechasContrato';
import type { InvitacionArriendo, MiArriendo, PagoPropio } from '../api/miArriendo';
import type { ActaEntrega, FotoDeActa } from '../api/entrega';
import type {
  CobroArreglo,
  DetalleArrendador,
  DetalleInquilino,
  SeguimientoArreglo,
} from '../api/mantenimiento';
import type {
  AcuerdoVigente,
  CuotaConEstado,
  EstadoCuenta,
  OtroCobro,
  PeriodoCuenta,
} from '../api/contratos';

export const fallo = (codigo: string, detalles?: unknown, status = 409) =>
  new ErrorApi({ status, codigo, mensaje: codigo, detalles });

const CANON = 130_000_000;

export function mesEa2(
  mes: string,
  estado: PeriodoCuenta['estado'],
  extra: Partial<PeriodoCuenta> = {},
): PeriodoCuenta {
  return {
    periodo: `${mes}-01T00:00:00.000Z`,
    fechaLimite: `${mes}-05T00:00:00.000Z`,
    canonVigenteCentavos: CANON,
    estado,
    montoAprobadoCentavos: estado === 'PAGADO' ? CANON : 0,
    descuentoCentavos: 0,
    aPagarCentavos: CANON,
    en_acuerdo: false,
    en_mora: estado === 'VENCIDO',
    desacuerdo_abierto: false,
    ...extra,
  };
}

export const cuotaEa2 = (
  numero: number,
  estado: CuotaConEstado['estado'],
  vence: string,
  extra: Partial<CuotaConEstado> = {},
): CuotaConEstado => ({
  id: `q${numero}`,
  numero,
  valor_centavos: 55_000_000,
  vence: `${vence}T00:00:00.000Z`,
  pagado_centavos: estado === 'PAGADO' ? 55_000_000 : 0,
  pendiente_centavos: estado === 'PAGADO' ? 0 : 55_000_000,
  estado,
  ...extra,
});

export const acuerdoVigenteEa2 = (extra: Partial<AcuerdoVigente> = {}): AcuerdoVigente => ({
  id: 'a1',
  pendiente_centavos: 110_000_000,
  cuotas: [
    cuotaEa2(1, 'PAGADO', '2026-09-20'),
    cuotaEa2(2, 'PENDIENTE', '2026-10-20'),
    cuotaEa2(3, 'PENDIENTE', '2026-11-20'),
  ],
  cuota_que_toca: 'q2',
  con_cuota_vencida: false,
  cubre_saldo_anterior: false,
  cobros_arreglo: [],
  ...extra,
});

export const otroCobroEa2 = (extra: Partial<OtroCobro> = {}): OtroCobro => ({
  cobro_arreglo_id: 'k1',
  solicitud_id: 's1',
  titulo: 'Humedad en la habitación',
  total: 9_000_000,
  pagado: 0,
  pendiente: 9_000_000,
  desde: '2026-09-29T15:00:00.000Z',
  ...extra,
});

export const cuentaEa2 = (extra: Partial<EstadoCuenta> = {}): EstadoCuenta => ({
  estadoPago: 'pendiente',
  periodos: [
    mesEa2('2026-08', 'PAGADO'),
    mesEa2('2026-09', 'PAGADO'),
    mesEa2('2026-10', 'PENDIENTE'),
  ],
  saldo_anterior: null,
  otros_cobros: [],
  descuentos_por_venir: [],
  acuerdo_vigente: null,
  saldo_a_favor_centavos: 0,
  ...extra,
});

// ---- Arreglos ----

export const seguimientoEa2 = (
  id: string,
  tipo: SeguimientoArreglo['tipo'],
  extra: Partial<SeguimientoArreglo> = {},
): SeguimientoArreglo => ({
  id,
  autor: 'ARRENDADOR',
  tipo,
  texto: null,
  archivo_url: tipo === 'NOTA' ? null : `https://b.test/${id}.jpg?token=VIEJO`,
  archivo_tipo: tipo === 'NOTA' ? null : 'IMAGEN',
  creado_en: '2026-09-28T15:00:00.000Z',
  ...extra,
});

export const cobroEa2 = (extra: Partial<CobroArreglo> = {}): CobroArreglo => ({
  id: 'k1',
  sentido: 'LO_PAGA_EL_INQUILINO',
  valor_centavos: 9_000_000,
  motivo: 'El tubo se rompió al colgar el mueble.',
  estado: 'PROPUESTO',
  propuesto_por: 'ARRENDADOR',
  creado_en: '2026-10-01T15:00:00.000Z',
  cerrado_en: null,
  costo_centavos: 18_000_000,
  pagado_centavos: 0,
  pendiente_centavos: 0,
  descuentos: [],
  quitar_pedido_por: null,
  ...extra,
});

const arregloComun = {
  id: 's1',
  arrendador_id: 'a1',
  unidad_id: 'u1',
  inquilino_id: 'q1',
  descripcion: 'Hay humedad en la pared del cuarto.',
  urgencia: 'MEDIO',
  estado: 'EN_PROCESO',
  creado_en: '2026-09-26T15:00:00.000Z',
  actualizado_en: '2026-09-28T15:00:00.000Z',
  resuelta_en: null,
  adjunto_url: null,
  adjunto_tipo: null,
  titulo: 'Humedad en la habitación',
  contrato_id: 'c1',
  pedida_por: 'INQUILINO',
  anotada_por: 'INQUILINO',
  pedida_el: null,
  visita_en: null,
  visita_franja: null,
  respuesta_inquilino: null,
  respondida_en: null,
  veces_reabierta: 0,
  dias_que_tomo: null,
  seguimientos: [],
  cobros: [],
  base_legal: [],
} satisfies Partial<DetalleInquilino>;

export const arregloInquilinoEa2 = (extra: Partial<DetalleInquilino> = {}) =>
  ({ ...arregloComun, ...extra }) as DetalleInquilino;

export const arregloEa2 = (extra: Partial<DetalleArrendador> = {}) =>
  ({
    ...arregloComun,
    costo_centavos: null,
    lo_arreglo_nombre: null,
    lo_arreglo_telefono: null,
    unidad: { id: 'u1', nombre: 'Apto 202', inmueble: { id: 'i1', direccion: 'Calle 45 # 12-30' } },
    inquilino: { id: 'q1', nombre: 'Julián Herrera', telefono: '3001234567' },
    ...extra,
  }) as DetalleArrendador;

// ---- Entrega ----

export const fotoDeActaEa2 = (
  id: string,
  zona: string,
  extra: Partial<FotoDeActa> = {},
): FotoDeActa => ({
  id,
  zona,
  subida_por: 'ARRENDADOR',
  tomada_en: null,
  creado_en: '2026-08-15T15:00:00.000Z',
  foto_url: `https://b.test/${id}.jpg?token=T`,
  notas: [],
  comentario: null,
  ...extra,
});

export const actaEa2 = (extra: Partial<ActaEntrega> = {}): ActaEntrega => ({
  id: 'v1',
  momento: 'ENTREGA',
  version: 1,
  estado: 'ENVIADA',
  es_la_ultima: true,
  juegos_de_llaves: 2,
  lectura_agua: '01482',
  lectura_luz: '20931',
  lectura_gas: null,
  observacion: 'La persiana de la sala no sube del todo.',
  creada_en: '2026-08-15T15:00:00.000Z',
  enviada_en: '2026-08-15T16:00:00.000Z',
  respondida_en: null,
  fotos: [fotoDeActaEa2('f1', 'Sala'), fotoDeActaEa2('f2', 'Cocina')],
  fotos_del_inquilino: [],
  notas_generales: [],
  huella: 'abc',
  ...extra,
});

// ---- Acuerdos ----

export const deudaEa2 = (
  mes: string,
  extra: Partial<AcuerdosDelContrato['se_puede_cubrir'][number]> = {},
): AcuerdosDelContrato['se_puede_cubrir'][number] => ({
  concepto: 'CANON',
  periodo: `${mes}-01T00:00:00.000Z`,
  cobro_arreglo_id: null,
  valor_centavos: CANON,
  en_acuerdo: false,
  ...extra,
});

/** De agosto y septiembre, en tres cuotas desde el 20 de octubre. */
export const acuerdoEa2 = (extra: Partial<Acuerdo> = {}): Acuerdo => ({
  id: 'a1',
  estado: 'PROPUESTO',
  propuesto_por: 'ARRENDADOR',
  total_centavos: 165_000_000,
  pagado_centavos: 0,
  pendiente_centavos: 165_000_000,
  cubiertos: ['2026-08', '2026-09'].map((mes) => ({
    concepto: 'CANON',
    periodo: `${mes}-01T00:00:00.000Z`,
    cobro_arreglo_id: null,
    valor_centavos: 82_500_000,
    abonado_centavos: 0,
  })),
  cuotas: [
    cuotaEa2(1, 'PENDIENTE', '2026-10-20'),
    cuotaEa2(2, 'PENDIENTE', '2026-11-20'),
    cuotaEa2(3, 'PENDIENTE', '2026-12-20'),
  ],
  cuota_que_toca: null,
  con_cuota_vencida: false,
  terminar_pedido_por: null,
  anterior_id: null,
  propuesto_en: '2026-10-01T15:00:00.000Z',
  aceptado_en: null,
  cerrado_en: null,
  ...extra,
});

/** Lo que respondería la vista previa: parte en cuotas iguales o repite las escritas. */
export function previaEa2(
  propuesta: {
    iguales?: { cantidad: number; primera: string };
    cuotas?: { valor_centavos: number; vence: string }[];
  },
  total = 260_000_000,
  huella = 'h1',
): VistaPreviaAcuerdo {
  const partes = propuesta.iguales?.cantidad ?? 1;
  // Pesos enteros: la última ajusta.
  const pareja = Math.floor(total / partes / 100) * 100;
  const cuotas =
    propuesta.cuotas ??
    Array.from({ length: propuesta.iguales?.cantidad ?? 0 }, (_, i) => ({
      valor_centavos: i === partes - 1 ? total - pareja * (partes - 1) : pareja,
      vence: sumarMeses(propuesta.iguales?.primera ?? '', i),
    }));
  return {
    cubiertos: [],
    total_centavos: total,
    cuotas: cuotas.map((c, i) => ({
      numero: i + 1,
      valor_centavos: c.valor_centavos,
      vence: `${c.vence}T00:00:00.000Z`,
    })),
    por_mes: cuotas.map((c) => ({
      mes: c.vence.slice(0, 7),
      arriendo_centavos: CANON,
      cuotas_centavos: c.valor_centavos,
      total_centavos: CANON + c.valor_centavos,
    })),
    huella,
  };
}

// ---- «Mi arriendo» ----

export const pagoPropioEa2 = (
  id: string,
  mes: string,
  extra: Partial<PagoPropio> = {},
): PagoPropio => ({
  id,
  mes,
  valor_centavos: 95_000_000,
  fecha: `${mes}-05`,
  medio: 'EFECTIVO',
  nota: null,
  con_foto: false,
  creado_en: `${mes}-05T15:00:00.000Z`,
  anulado_en: null,
  desde_el_enlace: null,
  pago_id: null,
  ...extra,
});

export const invitacionEa2 = (extra: Partial<InvitacionArriendo> = {}): InvitacionArriendo => ({
  id: 'i1',
  estado: 'ABIERTA',
  vencida: false,
  con_fotos: false,
  con_danos: false,
  creado_en: '2026-10-01T15:00:00.000Z',
  vence_en: '2026-10-15T15:00:00.000Z',
  respondida_en: null,
  tomada_en: null,
  ...extra,
});

export const miArriendoEa2 = (extra: Partial<MiArriendo> = {}): MiArriendo => ({
  id: 'r1',
  lugar: 'Mi apartamento',
  nombre_arrendador: 'Doña Elvira',
  valor_centavos: 95_000_000,
  dia_pago: 5,
  desde: '2026-08',
  estado: 'ACTIVO',
  contrato_id: null,
  creado_en: '2026-08-20T15:00:00.000Z',
  terminado_en: null,
  invitacion: null,
  meses: [
    { mes: '2026-10', estado: 'SIN_ANOTAR', anotado_centavos: 0 },
    { mes: '2026-09', estado: 'SIN_ANOTAR', anotado_centavos: 0 },
    { mes: '2026-08', estado: 'ANOTADO', anotado_centavos: 95_000_000 },
  ],
  pagos: [pagoPropioEa2('x1', '2026-08')],
  ...extra,
});
