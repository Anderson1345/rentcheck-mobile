// Cómo se dice un contrato en la v6: la línea de la lista, lo que falta, el avance y las cláusulas. Todas las fechas
// entran por parámetro: nada depende de hoy.
import type { ContratoDetalle } from '../../api/contratos';
import { contratoListaEjemplo } from '../../pruebas/datosContratos';
import { admitePazYSalvo } from '../pazYSalvo';
import {
  clausulasDelContrato,
  detalleDeContrato,
  mesYAnio,
  plazoDeContrato,
  resumenDeContratos,
  textoFalta,
} from '../presentacion';

const fila = (extra: Parameters<typeof contratoListaEjemplo>[0]) =>
  detalleDeContrato(
    contratoListaEjemplo({
      vinculado: true,
      estado: 'ACTIVO',
      estado_pago: 'AL_DIA',
      unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
      fecha_inicio: '2026-01-01T00:00:00.000Z',
      fecha_fin: '2026-12-31T00:00:00.000Z',
      ...extra,
    }),
  );

describe('detalleDeContrato', () => {
  it.each([
    ['al día', {}, 'Apto 302, hasta diciembre de 2026', undefined],
    ['sin entrar', { vinculado: false }, 'Apto 302, hasta diciembre de 2026. Aún no ha entrado', 'azul'],
    ['debe', { estado_pago: 'EN_MORA' }, 'Apto 302. Tiene saldo vencido', 'rojo'],
    [
      'debe y sin entrar',
      { estado_pago: 'EN_MORA', vinculado: false },
      'Apto 302. Tiene saldo vencido. Aún no ha entrado',
      'rojo',
    ],
    ['por empezar', { estado: 'PROGRAMADO' }, 'Apto 302, desde enero de 2026', undefined],
    ['terminado', { estado: 'VENCIDO' }, 'Apto 302. Terminó en diciembre de 2026', undefined],
    [
      'terminado con deuda',
      { estado: 'VENCIDO', estado_pago: 'EN_MORA' },
      'Apto 302. Terminó en diciembre de 2026, con saldo vencido',
      'rojo',
    ],
    ['terminado antes', { estado: 'TERMINADO_ANTICIPADAMENTE' }, 'Apto 302. Terminó antes', undefined],
    ['cancelado sin entrar', { estado: 'CANCELADO', vinculado: false }, 'Apto 302. Cancelado', undefined],
  ] as const)('%s', (_nombre, extra, texto, tono) => {
    expect(fila(extra)).toEqual(tono ? { texto, tono } : { texto });
  });
});

describe('resúmenes', () => {
  it('cuántos hay', () => {
    expect(resumenDeContratos(1, 0)).toBe('1 activo');
    expect(resumenDeContratos(6, 1)).toBe('6 activos y 1 por empezar');
    expect(resumenDeContratos(0, 2)).toBe('2 por empezar');
    expect(resumenDeContratos(0, 0)).toBe('Ninguno activo');
  });

  it('mes y año del día calendario, sin correrse por la zona horaria', () => {
    expect(mesYAnio('2027-06-01T00:00:00.000Z')).toBe('junio de 2027');
  });
});

describe('lo que falta', () => {
  it.each([
    ['2026-10-02', '2027-09-30', 'Faltan 11 meses'],
    ['2026-10-30', '2026-12-30', 'Faltan 2 meses'],
    ['2026-10-31', '2026-12-30', 'Faltan 60 días'],
    ['2026-12-29', '2026-12-30', 'Falta 1 día'],
    ['2026-12-30', '2026-12-30', 'Termina hoy'],
    ['2027-01-15', '2026-12-30', 'Termina hoy'],
  ])('de %s a %s: %s', (hoy, fin, texto) => {
    expect(textoFalta(hoy, fin)).toBe(texto);
  });

  it('el avance va de 0 a 1 y los últimos 90 días se pueden alargar', () => {
    const mitad = plazoDeContrato('2026-01-01', '2026-12-27', '2026-06-30');
    expect(mitad.avance).toBeCloseTo(0.5, 2);
    expect(mitad.desdeAlargar).toBeCloseTo(0.75, 2);
    expect(plazoDeContrato('2026-01-01', '2026-12-31', '2030-01-01').avance).toBe(1);
    // Un contrato de menos de 90 días se puede alargar desde el principio.
    expect(plazoDeContrato('2026-01-01', '2026-02-01', '2026-01-10').desdeAlargar).toBe(0);
  });
});

describe('clausulasDelContrato', () => {
  const base: ContratoDetalle = {
    id: 'c1',
    estado: 'ACTIVO',
    tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
    fecha_inicio: '2026-01-01T00:00:00.000Z',
    fecha_fin: '2026-12-31T00:00:00.000Z',
    canon_centavos: 255_000_000,
    dia_pago: 5,
    vinculado: true,
    inquilino: { id: 'q1', nombre: 'Camilo Pardo' },
    unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
    codigo_acceso: null,
  };
  const de = (extra: Partial<ContratoDetalle>, datos = {}) =>
    Object.fromEntries(
      clausulasDelContrato({ ...base, ...extra }, datos).map((c) => [c.nombre, c.texto]),
    );

  it('lo que el servidor no da, no sale', () => {
    const c = de({});
    expect(Object.keys(c)).toEqual([
      'Inmueble',
      'Arrendatario',
      'Arriendo',
      'Duración',
      'Última subida',
      'Respaldo',
      'Reglas',
    ]);
    expect(c.Arrendatario).toBe('Camilo Pardo.');
    expect(c.Arriendo).toBe('$2.550.000 cada mes, a más tardar el día 5.');
  });

  it('con todo: partes, dirección, cómo se paga, respaldo y reglas', () => {
    const c = de(
      {
        forma_pago: 'Transferencia',
        datos_recaudo: 'Ahorros 123',
        datos_fiador_o_poliza: 'Póliza 9',
        condicionesParticularesTexto: 'Sin mascotas',
      },
      { arrendador: 'Marta Ríos', direccion: 'Calle 45 # 12-30' },
    );
    expect(c.Inmueble).toBe('Apto 302, Calle 45 # 12-30.');
    expect(c.Arrendador).toBe('Marta Ríos.');
    expect(c['Cómo se paga']).toBe('Transferencia\nAhorros 123');
    expect(c.Respaldo).toBe('Póliza 9');
    expect(c.Reglas).toBe('Sin mascotas');
  });

  it('el depósito nunca sale en vivienda, y en comercial solo si es mayor que 0', () => {
    expect(de({ deposito_centavos: 1_000_000_00 })).not.toHaveProperty('Depósito');
    const local = { tipo_plantilla: 'LOCAL_COMERCIAL' as const };
    expect(de({ ...local, deposito_centavos: 0 })).not.toHaveProperty('Depósito');
    expect(de({ ...local, deposito_centavos: 1_000_000_00 }).Depósito).toBe('$1.000.000.');
  });
});

it('el paz y salvo se ofrece activo o terminado, no por empezar ni cancelado', () => {
  expect(admitePazYSalvo('ACTIVO')).toBe(true);
  expect(admitePazYSalvo('VENCIDO')).toBe(true);
  expect(admitePazYSalvo('TERMINADO_ANTICIPADAMENTE')).toBe(true);
  expect(admitePazYSalvo('PROGRAMADO')).toBe(false);
  expect(admitePazYSalvo('CANCELADO')).toBe(false);
});
