// Respaldo y reglas (RV6, pasos 6 y 7): lo que se escoge se escribe en los dos textos de siempre, y un texto que no se
// puede repartir se queda completo en el campo libre.
import {
  errorDeRespaldo,
  escribirReglas,
  escribirRespaldo,
  leerReglas,
  leerRespaldo,
  REGLAS,
  SIN_RESPALDO,
} from '../acuerdos';

describe('respaldo', () => {
  it.each([
    [{}, ''],
    [{ tipo: 'codeudor', nombre: 'Pedro Ruiz' }, 'codeudor Pedro Ruiz'],
    [
      { tipo: 'codeudor', nombre: ' Pedro Ruiz ', cedula: '1020 ', celular: ' 319 555' },
      'codeudor Pedro Ruiz, con cédula 1020 y celular 319 555',
    ],
    [{ tipo: 'fiador', nombre: 'Ana Gil', cedula: '99' }, 'fiador Ana Gil, con cédula 99'],
    [{ tipo: 'fiador', nombre: 'Ana Gil', celular: '31' }, 'fiador Ana Gil, con celular 31'],
    [{ tipo: 'codeudor', cedula: '99' }, 'codeudor, con cédula 99'],
    [{ tipo: 'poliza', nombre: 'Seguros X' }, 'póliza de arrendamiento con Seguros X'],
    [
      { tipo: 'poliza', nombre: 'Seguros X', numero: 'A-1' },
      'póliza de arrendamiento con Seguros X, número A-1',
    ],
    [{ tipo: 'libre', libre: ' Lo que sea ' }, ' Lo que sea '],
  ] as const)('%j se escribe «%s» y se vuelve a leer igual', (parcial, texto) => {
    const r = { ...SIN_RESPALDO, ...parcial };
    expect(escribirRespaldo(r)).toBe(texto);
    const leido = leerRespaldo(texto);
    expect(leido.tipo).toBe(r.tipo);
    expect(escribirRespaldo(leido)).toBe(texto);
    expect(leido.nombre).toBe(r.nombre.trim());
    expect(leido.cedula).toBe(r.cedula.trim());
    expect(leido.celular).toBe(r.celular.trim());
  });

  it.each([
    'Codeudor: Pedro Ruiz, C.C. 1020',
    'Pedro Ruiz y Ana Gil, codeudores solidarios',
    'codeudor  Pedro',
    'codeudor Pedro\ny su esposa',
    'codeudor Pedro, con cédula 1 y celular 2 ',
    'Póliza de arrendamiento con Seguros X',
  ])('«%s» no se reparte: sale completo y no cambia ni una letra', (texto) => {
    expect(leerRespaldo(texto)).toEqual({ ...SIN_RESPALDO, tipo: 'libre', libre: texto });
    expect(escribirRespaldo(leerRespaldo(texto))).toBe(texto);
  });

  it('solo falta algo si se escogió quién y no se dijo su nombre', () => {
    expect(errorDeRespaldo('')).toBeNull();
    expect(errorDeRespaldo('Mi hermana')).toBeNull();
    expect(errorDeRespaldo('fiador Ana')).toBeNull();
    expect(errorDeRespaldo('fiador, con cédula 9')).toContain('nombre del fiador');
    expect(errorDeRespaldo('póliza de arrendamiento, número 3')).toContain('aseguradora');
  });
});

describe('reglas', () => {
  it('todas las combinaciones, con y sin otra regla, se escriben y se leen igual', () => {
    for (let mascara = 0; mascara < 2 ** REGLAS.length; mascara += 1) {
      const claves = REGLAS.filter((_, i) => mascara & (1 << i)).map((r) => r.clave);
      for (const otra of ['', 'No se fuma adentro.', 'Una.\nDos.']) {
        const texto = escribirReglas({ claves, otra });
        expect(leerReglas(texto)).toEqual({ claves, otra });
      }
    }
  });

  it('el orden en que se prenden no cambia el texto', () => {
    expect(escribirReglas({ claves: ['administracion', 'mascotas'], otra: ' Una. ' })).toBe(
      'Se aceptan mascotas. El canon incluye la cuota de administración. Una.',
    );
  });

  it.each([
    'Se aceptan mascotas pequeñas.',
    'No se fuma. Se aceptan mascotas.',
    'Se aceptan mascotas.\nNo se fuma.',
    'Se aceptan mascotas.  Doble espacio.',
    ' El canon incluye la cuota de administración.',
    'Texto con espacio al final ',
  ])('«%s» se queda completo en el campo libre', (texto) => {
    expect(leerReglas(texto)).toEqual({ claves: [], otra: texto });
  });

  // plantillas-contrato.ts del servidor: en vivienda los servicios los paga EL ARRENDATARIO salvo que las condiciones
  // digan otra cosa, y en las tres está prohibido subarrendar sin permiso escrito.
  it('no contradicen la plantilla ni repiten lo que ya dice', () => {
    const vivienda = REGLAS.filter((r) => r.para.includes('VIVIENDA_URBANA_LEY_820'));
    expect(vivienda.map((r) => r.clave)).toEqual(['mascotas', 'serviciosArrendador', 'administracion']);
    expect(REGLAS.map((r) => r.frase).join(' ')).not.toMatch(/subarr/i);
  });
});
