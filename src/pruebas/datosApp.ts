// Lo que responde el servidor para abrir la app entera, en los dos roles: tres arriendos (uno debe, uno tiene un pago
// por revisar y uno está al día) y el arriendo de quien vive en el Apto 302. Hoy es 2 de octubre de 2026 (reloj.ts).
import type { borde as Borde } from './borde';
import { contratoListaEjemplo } from './datosContratos';
import { inmuebleEjemplo, unidadEjemplo } from './datosInmuebles';
import { cuentaDelMes, pagoEjemplo } from './datosPagos';
import { panelEjemplo, unidadOcupacion } from './datosPanel';
import { alDiaEjemplo } from './datosServicios';

const UNIDADES = [
  { id: 'u1', nombre: 'Apto 302', contrato: 'c1', quien: 'Camilo Pardo' },
  { id: 'u2', nombre: 'Apto 101', contrato: 'c2', quien: 'Laura Gómez' },
  { id: 'u3', nombre: 'Casa', contrato: 'c3', quien: 'Zoe Paz' },
];

const mes = (m: string, estado: string) => ({
  periodo: `2026-${m}-01T00:00:00.000Z`,
  fechaLimite: `2026-${m}-05T00:00:00.000Z`,
  canonVigenteCentavos: 100_000_000,
  estado,
  montoAprobadoCentavos: estado === 'PAGADO' ? 100_000_000 : 0,
});

export const cuentaEjemplo = {
  estadoPago: 'pendiente',
  periodos: [mes('08', 'PAGADO'), mes('09', 'PAGADO'), mes('10', 'PENDIENTE')],
  saldo_anterior: null,
};

export const politicaEjemplo = {
  version: 'v2',
  vigente_desde: '2026-10-01',
  borrador: false,
  url: 'https://ejemplo.test/legal/politica',
};

const comunes = {
  'GET /auth/capacidades': {
    verificacion_correo: true,
    recuperacion_contrasena: true,
    ia: { activa: false },
  },
  'GET /avisos/preferencias': {
    disponible: true,
    preferencias: [
      { grupo: 'PAGOS', activo: true },
      { grupo: 'ARREGLOS', activo: false },
    ],
  },
};

const persona = {
  nombre: 'Marta Ríos',
  correo: 'marta@ejemplo.com',
  telefono: '3001234567',
  cedula: '1020304050',
  requiere_aceptar_politica: false,
};

export const RUTAS_DE_EJEMPLO: Record<string, unknown> = {
  ...comunes,
  'GET /alertas/conteo': { no_leidas: 0 },
  'GET /arrendadores/perfil': { id: 'arrendador', ...persona, foto_cedula_nit_url: null },
  'GET /arrendadores/panel': panelEjemplo({
    mes: '2026-10',
    calculado_para: '2026-10-02',
    ocupacion: {
      ...panelEjemplo().ocupacion,
      unidades: 3,
      ocupadas: 3,
      unidades_detalle: [
        unidadOcupacion('u1', 'i1', 'EN_MORA'),
        unidadOcupacion('u2', 'i1', 'AL_DIA'),
        unidadOcupacion('u3', 'i1', 'AL_DIA'),
      ],
    },
    mora: { contratos: 1, periodos: 1, total_centavos: 100_000_000 },
    morosos: [
      {
        contrato_id: 'c1',
        unidad: { id: 'u1', nombre: 'Apto 302' },
        inmueble: { id: 'i1', direccion: 'Calle 45 # 12-30' },
        inquilino: { nombre: 'Camilo Pardo' },
        periodos: 1,
        monto_centavos: 100_000_000,
        dias_mora: 27,
        periodo_mas_antiguo: '2026-09-01',
        telefono: '3001234567',
        periodos_detalle: [{ periodo: '2026-09-01', estado: 'VENCIDO', saldo_centavos: 100_000_000 }],
      },
    ],
  }),
  'GET /inmuebles': [
    inmuebleEjemplo({
      unidades: UNIDADES.map((u) => unidadEjemplo({ id: u.id, nombre: u.nombre })),
    }),
  ],
  'GET /contratos/c1': {
    ...contratoListaEjemplo({ id: 'c1', unidad_id: 'u1', vinculado: true }),
    unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
    inquilino: { id: 'q-u1', nombre: 'Camilo Pardo', telefono: '3001234567' },
  },
  'GET /contratos': UNIDADES.map((u) =>
    contratoListaEjemplo({
      id: u.contrato,
      unidad_id: u.id,
      unidad: { id: u.id, nombre: u.nombre, tipo: 'APARTAMENTO' },
      inquilino: { id: `q-${u.id}`, nombre: u.quien },
      vinculado: true,
    }),
  ),
  'GET /pagos?estado=PENDIENTE': [
    pagoEjemplo('p2', { contrato_id: 'c2', medio: 'TRANSFERENCIA', periodo_cuenta: cuentaDelMes('EN_REVISION') }),
  ],
  ...Object.fromEntries(UNIDADES.map((u) => [`GET /contratos/${u.contrato}/estado-cuenta`, cuentaEjemplo])),

  'GET /inquilino/alertas/conteo': { no_leidas: 0 },
  'GET /inquilino/perfil': { id: 'inquilino', ...persona },
  'GET /inquilino/contratos': [
    {
      id: 'c1',
      estado: 'ACTIVO',
      fecha_inicio: '2026-08-01T00:00:00.000Z',
      fecha_fin: '2027-07-31T00:00:00.000Z',
      unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
      inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
      estado_pago: 'al_dia',
    },
  ],
  'GET /inquilino/contratos/c1/panel': {
    contrato_id: 'c1',
    estado: 'ACTIVO',
    fecha_fin: '2027-07-31T00:00:00.000Z',
    dias_restantes: 302,
    canon_vigente_centavos: 100_000_000,
    estado_pago: 'pendiente',
    proximo_periodo: {
      periodo: '2026-10-01T00:00:00.000Z',
      fecha_limite: '2026-10-05T00:00:00.000Z',
      monto_centavos: 100_000_000,
      estado: 'PENDIENTE',
      referencia: 'REF-AAAAA-BBBBB',
    },
    periodos_vencidos: { cantidad: 0, total_pendiente_centavos: 0, periodos: [] },
  },
  'GET /inquilino/contratos/c1': {
    contratoId: 'c1',
    unidad: { id: 'u1' },
    estado: 'ACTIVO',
    programado: false,
    datos_recaudo: 'Ahorros 123-456 a nombre de Marta Ríos',
    fecha_inicio: '2026-08-01T00:00:00.000Z',
    fecha_fin: '2027-07-31T00:00:00.000Z',
  },
  'GET /inquilino/contratos/c1/estado-cuenta': cuentaEjemplo,
  'GET /inquilino/contratos/c1/al-dia': alDiaEjemplo(),
  'GET /inquilino/contratos/c1/recibos': [],
  'GET /pagos/mios?contratoId=c1': [],
  'GET /inquilino/solicitudes?contratoId=c1': [
    {
      id: 's1',
      arrendador_id: 'a1',
      unidad_id: 'u1',
      inquilino_id: 'inquilino',
      descripcion: 'Goteo en el lavaplatos',
      urgencia: 'MEDIO',
      estado: 'EN_PROCESO',
      creado_en: '2026-09-30T15:00:00.000Z',
      actualizado_en: '2026-09-30T15:00:00.000Z',
      adjunto_url: null,
      adjunto_tipo: null,
    },
  ],
};

export function llenar(borde: typeof Borde): void {
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) borde.cuando(ruta, respuesta);
}
