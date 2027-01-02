// La visita de hoy y el contrato por aceptar en el Inicio de quien vive en arriendo, y cuándo se va.
import type { ConversacionBusca } from '../../api/conversaciones';
import type { ContratoInquilinoDetalle } from '../../api/inquilino';
import { pendientesDelPortal, seVa } from '../delPortal';

const AHORA = new Date('2026-10-02T17:00:00Z');
const DIRECCION = 'Calle 100 # 7-21';
const charla = (datos: Partial<ConversacionBusca>, arrienda = 'Rodrigo') =>
  ({
    id: 'c1',
    toca: 'ESPERAR',
    visita: null,
    anuncio: { titulo: 'Apartamento de 2 habitaciones', barrio: 'Niza', arrienda },
    ...datos,
  }) as ConversacionBusca;

it('la visita de hoy dice la hora y el barrio, nunca la dirección', () => {
  const visita = {
    estado: 'CONFIRMADA',
    escogido: '2026-10-02T20:00:00Z',
    lugar: { direccion: DIRECCION },
  } as unknown as ConversacionBusca['visita'];
  const [p] = pendientesDelPortal([charla({ visita })], AHORA);
  expect(p).toMatchObject({
    titulo: 'Hoy tienes una visita a las 3:00\u00a0p.\u00a0m.',
    detalle: 'Apartamento de 2 habitaciones, Niza',
    ruta: { pathname: '/charla/[id]/visita', params: { id: 'c1' } },
  });
  expect(JSON.stringify(p)).not.toContain(DIRECCION);
});

it('el contrato por aceptar abre el contrato, con quién lo hizo si hay un nombre', () => {
  const [p] = pendientesDelPortal([charla({ toca: 'ACEPTAR_CONTRATO' })], AHORA);
  expect(p.ruta).toEqual({ pathname: '/charla/[id]/contrato', params: { id: 'c1' } });
  expect(p.escena).toMatchObject({ titulo: 'Rodrigo te hizo el contrato', boton: 'Leerlo' });
  const [sinNombre] = pendientesDelPortal([charla({ toca: 'ACEPTAR_CONTRATO' }, 'Quien arrienda')], AHORA);
  expect(sinNombre.escena.titulo).toBe('Tu contrato está listo');
  expect(pendientesDelPortal([charla({ toca: 'RESPONDER' })], AHORA)).toEqual([]);
});

describe('¿se va?', () => {
  const contrato = (datos: object) =>
    ({
      estado: 'ACTIVO',
      fecha_fin: '2027-07-31T00:00:00.000Z',
      aviso_no_renovacion: { estado: 'NINGUNO' },
      terminacion_anticipada: { estado: 'NINGUNA' },
      ...datos,
    }) as unknown as ContratoInquilinoDetalle;
  const terminacion = (estado: string, solicitada_por: string) => ({
    terminacion_anticipada: { estado, solicitada_por, fecha_efectiva: '2026-12-15T00:00:00.000Z' },
  });

  it.each([
    ['sin contrato a la mano', undefined, null],
    ['un servidor de antes que no manda nada', { aviso_no_renovacion: undefined, terminacion_anticipada: undefined }, null],
    ['nada en curso', {}, null],
    ['avisó que no renueva', { aviso_no_renovacion: { estado: 'DADO' } }, { hasta: '31 de julio de 2027' }],
    ['la pidió y no han respondido: sin fecha', terminacion('SOLICITADA', 'INQUILINO'), { hasta: null }],
    ['se la pidieron y no ha aceptado', terminacion('SOLICITADA', 'ARRENDADOR'), null],
    ['aceptada por los dos', terminacion('CONFIRMADA', 'ARRENDADOR'), { hasta: '15 de diciembre de 2026' }],
    ['ya terminó', { estado: 'VENCIDO', aviso_no_renovacion: { estado: 'DADO' } }, null],
  ] as const)('%s', (_que, datos, esperado) => {
    expect(seVa(datos && contrato(datos))).toEqual(esperado);
  });
});
