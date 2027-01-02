import type { ContratoInquilinoResumen } from '../../api/inquilino';
import type { MiArriendoResumen } from '../../api/miArriendo';
import { juegoDe } from '../juegoDePestanas';

const contrato = (estado: string, pendientes?: object) => ({ id: estado, estado, pendientes }) as unknown as ContratoInquilinoResumen;
const propio = (estado: string) => ({ id: 'p', estado }) as unknown as MiArriendoResumen;
const base = { portal: true, contratos: [], panelDelUltimo: undefined, propios: [] };
const panel = (cantidad: number) => ({ contratoFinalizado: true, periodos_vencidos: { cantidad } }) as never;

it('sin portal, las de siempre, pase lo que pase', () => {
  expect(juegoDe({ ...base, portal: false })).toBe('siempre');
  expect(juegoDe({ ...base, portal: false, contratos: undefined, propios: undefined })).toBe('siempre');
});
it('con un contrato, también uno por empezar, las de quien vive ahí', () => {
  expect(juegoDe({ ...base, contratos: [contrato('ACTIVO')] })).toBe('vive');
  expect(juegoDe({ ...base, contratos: [contrato('VENCIDO'), contrato('PROGRAMADO')], propios: undefined })).toBe('vive');
});
it('sin contrato: con «Mi arriendo», las de quien vive ahí; sin él, las de quien busca', () => {
  expect(juegoDe({ ...base, propios: [propio('ACTIVO')] })).toBe('vive');
  expect(juegoDe({ ...base, propios: [propio('TERMINADO')] })).toBe('busca');
  expect(juegoDe(base)).toBe('busca');
  expect(juegoDe({ ...base, propios: 'sin-ruta' })).toBe('busca');
});
it('al terminar todo vuelve a buscar, salvo que todavía deba o falte su respuesta', () => {
  const contratos = [contrato('VENCIDO')];
  expect(juegoDe({ ...base, contratos, panelDelUltimo: panel(0) })).toBe('busca');
  expect(juegoDe({ ...base, contratos, panelDelUltimo: panel(2) })).toBe('vive');
  expect(juegoDe({ ...base, contratos: [contrato('VENCIDO', { entregas: { cantidad: 1 } })] })).toBe('vive');
});
it('mientras no se sabe, no se decide', () => {
  expect(juegoDe({ ...base, contratos: undefined })).toBeNull();
  expect(juegoDe({ ...base, propios: undefined })).toBeNull();
  expect(juegoDe({ ...base, contratos: [contrato('VENCIDO')], panelDelUltimo: 'pendiente' })).toBeNull();
});
