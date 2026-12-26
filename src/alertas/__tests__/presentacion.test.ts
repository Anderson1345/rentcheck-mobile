import openapi from '../../../docs/api/openapi.json';
import { DIBUJOS } from '../../componentes/v6/dibujos';
import { PRESENTACION_ALERTA, presentacionDeAlerta } from '../presentacion';

// Los 59 valores salen del OpenAPI del repo: si el backend agrega uno y se regenera, esta prueba y
// `Record<TipoAlerta, …>` (en compilación) obligan a darle presentación.
const TIPOS: string[] = openapi.components.schemas.TipoAlerta.enum;

describe('presentación de las alertas', () => {
  it('el OpenAPI trae los 59 tipos de alerta', () => {
    expect(TIPOS).toHaveLength(59);
  });

  it.each(TIPOS)('%s tiene dibujo existente, tono válido y título corto', (tipo) => {
    const p = PRESENTACION_ALERTA[tipo as keyof typeof PRESENTACION_ALERTA];
    expect(p).toBeDefined();
    expect(Object.keys(DIBUJOS)).toContain(p.dibujo);
    expect(p.titulo.trim().length).toBeGreaterThan(0);
    expect(p.titulo.length).toBeLessThanOrEqual(32);
  });

  it('no hay presentaciones de tipos que el OpenAPI no tiene', () => {
    expect(Object.keys(PRESENTACION_ALERTA).sort()).toEqual([...TIPOS].sort());
  });

  it('un tipo desconocido que llegue del servidor cae a una presentación segura', () => {
    const p = presentacionDeAlerta('TIPO_DEL_FUTURO');
    expect(p.dibujo).toBe('campana');
    expect(p.titulo).toBe('Aviso');
  });

  it('un tipo conocido devuelve su presentación', () => {
    expect(presentacionDeAlerta('PAGO_RECHAZADO')).toEqual(PRESENTACION_ALERTA.PAGO_RECHAZADO);
  });
});
