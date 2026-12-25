// «Todo al día» de ejemplo para las pruebas, con la forma real de GET /contratos/:id/al-dia (hoy es HOY_PRUEBAS).
import type { AlDia, FacturaServicio, ServicioAlDia } from '../api/servicios';

export const facturaEjemplo = (extra: Partial<FacturaServicio> = {}): FacturaServicio => ({
  id: 'f1',
  servicio: 'LUZ',
  mes: '2026-10',
  compartida: false,
  valor_centavos: 4_820_000,
  deuda_anterior_centavos: 0,
  consumo_desde: null,
  consumo_hasta: null,
  numero_cuenta: null,
  numero_factura: null,
  vence: null,
  subida_por: 'INQUILINO',
  subida_en: '2026-10-01T15:00:00.000Z',
  estado: 'FALTA',
  pagada_en: null,
  pago_anotado_por: null,
  con_comprobante: false,
  foto_url: null,
  comprobante_url: null,
  anulada_en: null,
  motivo_anulacion: null,
  mensaje_anulacion: null,
  ...extra,
});

export const servicioEjemplo = (extra: Partial<ServicioAlDia> = {}): ServicioAlDia => ({
  servicio: 'LUZ',
  modo: 'QUIEN_VIVE_AHI',
  estado: 'SIN_RECIBO',
  valor_centavos: null,
  dicho_por: null,
  con_comprobante: false,
  facturas: [],
  ...extra,
});

export const alDiaEjemplo = (extra: Partial<AlDia> = {}): AlDia => ({
  contrato_id: 'c1',
  mes: '2026-10',
  arriendo: {
    estado: 'PAGADO',
    valor_centavos: 130_000_000,
    pagado_centavos: 130_000_000,
    vence: '2026-10-05',
    dicho_por: 'INQUILINO',
    con_comprobante: true,
  },
  servicios: [],
  ...extra,
});

/** Lo que las pantallas de un arriendo usan de GET /contratos/c1 y de GET /inquilino/contratos/c1. */
export const contratoDeServicios = {
  arrendador: {
    id: 'c1',
    estado: 'ACTIVO',
    fecha_inicio: '2026-08-15T00:00:00.000Z',
    fecha_fin: '2027-08-14T00:00:00.000Z',
    inquilino: { id: 'q1', nombre: 'Julián Herrera' },
    unidad: { id: 'u1', nombre: 'Apto 202', tipo: 'APARTAMENTO', inmueble_id: 'i1' },
  },
  inquilino: {
    contratoId: 'c1',
    estado: 'ACTIVO',
    fecha_inicio: '2026-08-15T00:00:00.000Z',
    fecha_fin: '2027-08-14T00:00:00.000Z',
    unidad: { id: 'u1', nombre: 'Apto 202', tipo: 'APARTAMENTO', foto_principal_url: null },
    arrendador: { nombre: 'Rodrigo Ospina', telefono: '3105550101' },
  },
};
