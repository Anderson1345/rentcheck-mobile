// Un pago como lo responde el servidor de las etapas 1 a 3, para probar caminos enteros.
import type { Desacuerdo, PagoRespuesta } from '../api/pagos';

export const cuentaDelMes = (
  estado: 'PAGADO' | 'PARCIAL' | 'VENCIDO' | 'PENDIENTE' | 'EN_REVISION',
) => ({
  canon_vigente_centavos: 100_000_000,
  fecha_limite: '2026-10-05T00:00:00.000Z',
  monto_aprobado_centavos: estado === 'PAGADO' ? 100_000_000 : 0,
  estado,
});

export function pagoEjemplo(id: string, extra: Partial<PagoRespuesta> = {}): PagoRespuesta {
  return {
    id,
    arrendador_id: 'a1',
    contrato_id: 'c1',
    monto_centavos: 100_000_000,
    fecha_reportada: '2026-10-01T00:00:00.000Z',
    periodo: '2026-10-01T00:00:00.000Z',
    concepto: 'CANON',
    estado: 'PENDIENTE',
    situacion: 'POR_CONFIRMAR',
    medio: 'EFECTIVO',
    quien_anoto: 'INQUILINO',
    entregado_por: null,
    recibido_por: null,
    respuesta_inquilino: null,
    respondido_en: null,
    respondido_medio: null,
    motivo_rechazo: null,
    mensaje_rechazo: null,
    resuelto_en: null,
    anulado_en: null,
    motivo_anulacion: null,
    mensaje_anulacion: null,
    desacuerdo: null,
    referencia: 'REF-AAAAA-BBBBB',
    creado_en: '2026-10-01T21:00:00.000Z',
    actualizado_en: '2026-10-01T21:00:00.000Z',
    comprobante_url: null,
    comprobante_tipo: null,
    periodo_cuenta: cuentaDelMes('VENCIDO'),
    contrato: {
      id: 'c1',
      tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
      canon_centavos: 100_000_000,
      dia_pago: 5,
      forma_pago: 'Transferencia',
      deposito_centavos: null,
      fecha_inicio: '2026-01-01T00:00:00.000Z',
      fecha_fin: '2027-12-31T00:00:00.000Z',
      estado: 'ACTIVO',
      unidad: {
        id: 'u1',
        inmueble_id: 'm1',
        nombre: 'Apto 302',
        tipo: 'APARTAMENTO',
        metros_cuadrados: null,
        numero_habitaciones: null,
        numero_banos: null,
        canon_base_centavos: 100_000_000,
        ocupantes_maximos: null,
        acepta_mascotas: false,
        uso_permitido: 'RESIDENCIAL',
        foto_principal_url: null,
        creado_en: '2026-01-01T00:00:00.000Z',
        inmueble: { id: 'm1', direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
      },
      inquilino: { id: 'i1', nombre: 'Camilo Pardo', cedula: '1020304050', telefono: '3001234567' },
    },
    ...extra,
  };
}

export function desacuerdoEjemplo(extra: Partial<Desacuerdo> = {}): Desacuerdo {
  return {
    id: 'd1',
    tipo: 'NO_LO_RECIBI',
    abierto_por: 'ARRENDADOR',
    abierto_en: '2026-10-01T23:20:00.000Z',
    resuelto_en: null,
    resuelto_por: null,
    resolucion: null,
    versiones: [
      {
        id: 'v1',
        autor: 'INQUILINO',
        medio: 'APP',
        texto: null,
        foto_url: null,
        creado_en: '2026-10-01T23:20:00.000Z',
      },
      {
        id: 'v2',
        autor: 'ARRENDADOR',
        medio: 'APP',
        texto: 'Ese día no estuve en el apartamento.',
        foto_url: null,
        creado_en: '2026-10-01T23:20:00.000Z',
      },
    ],
    ...extra,
  };
}
