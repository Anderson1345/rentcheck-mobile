// Un cobro perdonado (EA3): se aceptó en una fecha y se perdonó en otra, y el servidor no deja proponer uno nuevo.
import { arregloEa2, cobroEa2 } from '../../pruebas/datosEa2';
import { cobroVigente, hechosDelArreglo, sePerdono } from '../detalle';

const perdonado = cobroEa2({
  estado: 'PERDONADO',
  sentido: 'LO_PAGA_EL_INQUILINO',
  propuesto_por: 'ARRENDADOR',
  valor_centavos: 10_000_000,
  creado_en: '2026-09-01T15:00:00Z',
  cerrado_en: '2026-09-02T15:00:00Z',
  perdonado_en: '2026-09-20T15:00:00Z',
  perdonado_centavos: 6_000_000,
  pendiente_centavos: 0,
});

it.each([
  ['arrendador', 'Camilo aceptó', 'Perdonaste lo que faltaba'],
  ['inquilino', 'Aceptaste', 'Marta te perdonó lo que faltaba'],
] as const)('%s: aceptar y perdonar son dos cosas, cada una en su fecha', (rol, acepto, perdono) => {
  const hechos = hechosDelArreglo(arregloEa2({ cobros: [perdonado] }), rol, rol === 'arrendador' ? 'Camilo' : 'Marta');
  const de = (clave: string) => hechos.find((h) => h.clave === `${perdonado.id}-${clave}`);
  expect(de('cierre')).toMatchObject({ que: acepto, cuando: '2026-09-02T15:00:00Z' });
  expect(de('perdonado')).toMatchObject({ que: perdono, cuando: '2026-09-20T15:00:00Z', texto: '$60.000' });
});

it('sigue contando como el de ese arreglo; uno pagado completo no se perdonó', () => {
  expect(cobroVigente(arregloEa2({ cobros: [perdonado] }))).toBe(perdonado);
  expect(sePerdono(perdonado)).toBe(true);
  expect(sePerdono(cobroEa2({ estado: 'ACEPTADO', pendiente_centavos: 0, perdonado_centavos: 0 }))).toBe(false);
});
