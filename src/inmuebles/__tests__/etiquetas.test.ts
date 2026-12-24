import { unidadEjemplo, unidadPrincipalNueva } from '../../pruebas/datosInmuebles';
import { unidadPorCompletar } from '../etiquetas';

describe('unidadPorCompletar', () => {
  it('residencial con algún dato en null: por completar', () => {
    expect(unidadPorCompletar(unidadPrincipalNueva())).toBe(true);
    expect(unidadPorCompletar(unidadEjemplo({ numero_banos: null }))).toBe(true);
  });

  it('residencial completa: no', () => {
    expect(unidadPorCompletar(unidadEjemplo())).toBe(false);
  });

  it('COMERCIAL con campos nulos NO está por completar (esos datos no se piden)', () => {
    expect(unidadPorCompletar(unidadPrincipalNueva({ uso_permitido: 'COMERCIAL' }))).toBe(false);
  });
});
