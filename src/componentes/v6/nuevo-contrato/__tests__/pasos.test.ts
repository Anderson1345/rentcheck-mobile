// Helpers puros del contrato nuevo (RV6): preguntas, validación repartida en los ocho pasos
// (con las mismas reglas de siempre), opciones de inicio y textos.
import { borradorInicial } from '../../../../contratos/esquemas';
import {
  erroresDePasoNuevo,
  NOMBRES_PASO,
  opcionesInicio,
  PASO_NUEVO,
  preguntaDePaso,
  primerPasoConErrores,
} from '../pasos';
import { REGLA_PRIMER_COBRO, mensajeDeCodigo, primerNombre, textoDeLlave } from '../textos';

const HOY = '2026-10-02';
const completo = {
  ...borradorInicial(HOY),
  unidadId: 'u1',
  plantilla: 'VIVIENDA_URBANA_LEY_820' as const,
  nombre: 'Camilo Pardo',
  documento: '1020304050',
  telefono: '300',
  canonCentavos: 100,
  diaPago: '5',
  formaPago: 'Transferencia',
  datosRecaudo: 'x',
  fechaFin: '2027-10-01',
};

describe('pregunta según el tipo de unidad', () => {
  it('vivienda: quién va a vivir; local y parqueadero: a quién le arriendas', () => {
    expect(preguntaDePaso(PASO_NUEVO.INQUILINO, 'VIVIENDA_URBANA_LEY_820')).toBe(
      '¿Quién va a vivir ahí?',
    );
    for (const plantilla of ['LOCAL_COMERCIAL', 'PARQUEADERO', null] as const) {
      expect(preguntaDePaso(PASO_NUEVO.INQUILINO, plantilla)).toBe('¿A quién le arriendas?');
    }
  });

  it('las demás preguntas', () => {
    expect(Object.values(PASO_NUEVO).map((paso) => preguntaDePaso(paso, null))).toEqual([
      '¿Qué vas a arrendar?',
      '¿A quién le arriendas?',
      '¿Cuánto paga al mes?',
      '¿Desde cuándo y qué día paga?',
      '¿Cómo te va a pagar?',
      '¿Alguien responde si no paga?',
      '¿Qué más acuerdan?',
      'Así queda el contrato',
    ]);
    expect(NOMBRES_PASO).toHaveLength(8);
  });
});

describe('validación repartida (las reglas de siempre)', () => {
  const vacio = borradorInicial(HOY);

  it('cada paso mira solo sus campos', () => {
    expect(Object.keys(erroresDePasoNuevo(PASO_NUEVO.ARRIENDO, vacio, HOY))).toEqual([
      'canonCentavos',
    ]);
    expect(Object.keys(erroresDePasoNuevo(PASO_NUEVO.FECHAS, vacio, HOY)).sort()).toEqual([
      'diaPago',
      'fechaFin',
    ]);
    expect(Object.keys(erroresDePasoNuevo(PASO_NUEVO.PAGA, vacio, HOY)).sort()).toEqual([
      'datosRecaudo',
      'formaPago',
    ]);
    expect(erroresDePasoNuevo(PASO_NUEVO.RESPALDO, vacio, HOY)).toEqual({});
    expect(erroresDePasoNuevo(PASO_NUEVO.REGLAS, vacio, HOY)).toEqual({});
    expect(erroresDePasoNuevo(PASO_NUEVO.REVISAR, vacio, HOY)).toEqual({});
  });

  it('el depósito se revisa con el arriendo; en vivienda se ignora', () => {
    const local = { ...completo, plantilla: 'LOCAL_COMERCIAL' as const, depositoCentavos: -5 };
    expect(Object.keys(erroresDePasoNuevo(PASO_NUEVO.ARRIENDO, local, HOY))).toEqual([
      'depositoCentavos',
    ]);
    expect(erroresDePasoNuevo(PASO_NUEVO.ARRIENDO, { ...completo, depositoCentavos: -5 }, HOY)).toEqual(
      {},
    );
  });

  it('codeudor escogido sin decir quién: no deja seguir ni crear; sin respaldo o escrito a mano, sí', () => {
    const con = (datosFiador: string) => ({ ...completo, datosFiador });
    expect(erroresDePasoNuevo(PASO_NUEVO.RESPALDO, con('codeudor'), HOY).datosFiador).toBe(
      'Escribe el nombre del codeudor, o elige «Nadie».',
    );
    expect(primerPasoConErrores(con('póliza de arrendamiento'), HOY)).toBe(PASO_NUEVO.RESPALDO);
    for (const texto of ['', 'codeudor Pedro Ruiz', 'Mi hermana responde']) {
      expect(primerPasoConErrores(con(texto), HOY)).toBeNull();
    }
  });

  it('el primer paso con errores (null si todo está bien)', () => {
    expect(primerPasoConErrores(completo, HOY)).toBeNull();
    expect(primerPasoConErrores({ ...completo, diaPago: '40' }, HOY)).toBe(PASO_NUEVO.FECHAS);
    expect(primerPasoConErrores({ ...completo, fechaFin: HOY }, HOY)).toBe(PASO_NUEVO.FECHAS);
    expect(primerPasoConErrores({ ...completo, unidadId: null }, HOY)).toBe(PASO_NUEVO.UNIDAD);
  });
});

describe('opciones de «Empieza»', () => {
  it('unidad libre: hoy y el 1 del mes siguiente', () => {
    expect(opcionesInicio('2026-10-02', null).map((o) => [o.titulo, o.fecha])).toEqual([
      ['Hoy', '2026-10-02'],
      ['1 de noviembre', '2026-11-01'],
    ]);
    expect(opcionesInicio('2026-12-31', null)[1].fecha).toBe('2027-01-01');
  });

  it('unidad con contrato: el día siguiente a su fin, sin prometer que quedará libre', () => {
    expect(opcionesInicio('2026-10-02', '2027-10-01').map((o) => [o.titulo, o.fecha])).toEqual([
      ['Después del actual', '2027-10-01'],
    ]);
  });
});

describe('textos', () => {
  it('la regla del primer cobro no lleva ninguna fecha', () => {
    expect(REGLA_PRIMER_COBRO).toBe(
      'Se cobra el arriendo completo, sin dividir por días. El primer cobro es el primer día de pago desde que empieza el contrato.',
    );
    expect(REGLA_PRIMER_COBRO).not.toMatch(/\d/);
  });

  it('primer nombre, llave y mensaje del código (el mismo de siempre)', () => {
    expect(primerNombre('  Ana María Ruiz ')).toBe('Ana');
    expect(textoDeLlave('3105550101')).toBe('Llave Bre-B: 3105550101');
    expect(mensajeDeCodigo('Camilo Pardo', 'RC-AB3D-9KPX', '2026-10-31T15:00:00.000Z')).toBe(
      'Hola Camilo Pardo, te invito a RentCheck para tu contrato de arriendo. Descarga la app y actívalo con el código RC-AB3D-9KPX. Vence el 31 de octubre de 2026.',
    );
  });
});
