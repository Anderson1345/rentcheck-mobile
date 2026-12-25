// El recibo que se reparte, de ejemplo para las pruebas, con la forma real del servidor.
import type { MiParte, Parte, Reclamo, Reparto, VistaPreviaReparto } from '../api/reparto';
import { facturaEjemplo } from './datosServicios';

export const facturaCompartida = (extra: Parameters<typeof facturaEjemplo>[0] = {}) =>
  facturaEjemplo({
    id: 'r1',
    servicio: 'AGUA',
    compartida: true,
    valor_centavos: 21_830_000,
    subida_por: 'ARRENDADOR',
    ...extra,
  });

export const reclamoEjemplo = (extra: Partial<Reclamo> = {}): Reclamo => ({
  id: 'x1',
  motivo: 'PERSONAS_EQUIVOCADAS',
  texto: 'Desde octubre somos dos.',
  foto_url: null,
  creado_en: '2026-10-01T15:00:00.000Z',
  resuelto_en: null,
  resolucion: null,
  explicacion: null,
  ...extra,
});

export const parteEjemplo = (extra: Partial<Parte> = {}): Parte => ({
  id: 'p1',
  contrato_id: 'c1',
  unidad: 'Apto 101',
  peso: 2,
  valor_centavos: 5_457_500,
  valor_anterior_centavos: null,
  entregado_centavos: 0,
  diferencia_centavos: 5_457_500,
  estado: 'POR_DAR',
  medio: null,
  dicha_en: null,
  recibida_en: null,
  reclamos: [],
  ...extra,
});

export const repartoEjemplo = (extra: Partial<Reparto> = {}): Reparto => ({
  factura: facturaCompartida(),
  version: 1,
  metodo: 'PERSONAS',
  enviado_en: '2026-10-01T15:00:00.000Z',
  partes: [parteEjemplo()],
  ...extra,
});

export const previaEjemplo = (extra: Partial<VistaPreviaReparto> = {}): VistaPreviaReparto => ({
  factura_id: 'r1',
  valor_centavos: 21_830_000,
  deuda_anterior_centavos: 0,
  metodo: 'PERSONAS',
  cambia: true,
  huella: 'h1',
  partes: [
    {
      contrato_id: 'c1',
      unidad: 'Apto 101',
      peso: 2,
      valor_centavos: 8_732_000,
      valor_anterior_centavos: null,
      entregado_centavos: 0,
      diferencia_centavos: 8_732_000,
    },
    {
      contrato_id: 'c2',
      unidad: 'Apto 201',
      peso: 3,
      valor_centavos: 13_098_000,
      valor_anterior_centavos: null,
      entregado_centavos: 0,
      diferencia_centavos: 13_098_000,
    },
  ],
  no_participan: [],
  ...extra,
});

export const miParteEjemplo = (extra: Partial<MiParte> = {}): MiParte => ({
  id: 'p1',
  factura: facturaCompartida({ vence: '2026-10-20' }),
  metodo: 'PERSONAS',
  version: 1,
  valor_anterior_centavos: null,
  participantes: [
    { quien: 'TU', peso: 1 },
    { quien: 'OTRA_UNIDAD', peso: 3 },
    { quien: 'QUIEN_ARRIENDA', peso: 2 },
  ],
  peso: 1,
  valor_centavos: 3_638_300,
  calculo: '1 de 6 personas de $218.300 son $36.383.',
  estado: 'POR_DAR',
  entregado_centavos: 0,
  diferencia_centavos: 3_638_300,
  medio: null,
  dicha_en: null,
  recibida_en: null,
  reclamos: [],
  ...extra,
});
