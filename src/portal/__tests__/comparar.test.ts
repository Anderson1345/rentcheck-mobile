// EA3 P4, lo puro: dos anuncios renglón por renglón y la búsqueda en dos renglones.
import type { AnuncioPublico } from '../../api/portal';
import { maximoQueAlcanza, nombresDe, NO_SE_SABE, renglonesComparados, resumenDeHistoria, textoDiferencia } from '../comparar';
import { resumenDeBusqueda } from '../frase';

const HOY = '2026-10-02';
const base = (datos: Partial<AnuncioPublico>): AnuncioPublico => ({
  codigo: 'A',
  titulo: 'Apartamento de 2 habitaciones',
  descripcion: null,
  tipo: 'APARTAMENTO',
  ciudad: 'Bogotá',
  localidad: 'Suba',
  barrio: 'Niza',
  fotos: [],
  metros_cuadrados: 42,
  numero_habitaciones: null,
  numero_banos: null,
  piso: null,
  ascensor: null,
  acepta_mascotas: null,
  amoblado: null,
  parqueadero: null,
  administracion: null,
  servicios_incluidos: null,
  respaldo_pedido: null,
  libre_desde: null,
  al_mes: {
    total_centavos: 187_000_000,
    renglones: [{ concepto: 'ARRIENDO', valor_centavos: 187_000_000, incluido: false, origen: 'DECLARADO' }],
  },
  arrienda: 'Rodrigo',
  ...datos,
});

it('lo que no se sabe de uno no es «No», y lo que no se sabe de ninguno no sale', () => {
  const a = base({ acepta_mascotas: false, respaldo_pedido: 'POLIZA' });
  const b = base({ libre_desde: '2026-12-15' });
  const renglones = Object.fromEntries(renglonesComparados(a, b, HOY).map((r) => [r.clave, [r.a, r.b]]));
  expect(renglones).toEqual({
    arriendo: ['$1.870.000', '$1.870.000'],
    area: ['42 m²', '42 m²'],
    mascotas: ['No acepta', NO_SE_SABE],
    respaldo: ['Póliza', NO_SE_SABE],
    libre: ['Ya', '15 de diciembre'],
  });
});

it('cuánto cambia lo dice el servidor, y cada uno se distingue aunque se llamen igual', () => {
  const a = base({});
  const b = base({ codigo: 'B', barrio: 'Pasadena', al_mes: { total_centavos: 175_500_000, renglones: [] } });
  expect(textoDiferencia({ a, b, diferencia_centavos: 11_500_000 })).toBe('El de Pasadena cuesta $115.000 menos al mes');
  expect(textoDiferencia({ a, b: a, diferencia_centavos: 0 })).toBe('Los dos cuestan lo mismo al mes');
  expect(nombresDe(a, a)).toEqual(['El primero', 'El segundo']);
  expect(nombresDe(a, base({ titulo: 'Otro' }))).toEqual([a.titulo, 'Otro']);
});

it('la historia en pocas palabras', () => {
  const quien_arrienda = { correo_comprobado: false, dias_promedio_en_resolver: null, arriendos_con_paz_y_salvo: null, origen: 'REGISTRO' as const };
  const arriendo = { mes: '2026-08', meses: 13, con_paz_y_salvo: null, origen: 'REGISTRO' as const };
  expect(resumenDeHistoria({ sin_datos: true, arriendos: [], arreglos: [], quien_arrienda })).toBeNull();
  expect(resumenDeHistoria({ sin_datos: false, arriendos: [arriendo, arriendo], arreglos: [], quien_arrienda })).toBe('2 arriendos');
});

it('el máximo que alcanza es redondo y nunca menor', () => {
  expect([138_000_000, 140_000_000, 140_000_100].map(maximoQueAlcanza)).toEqual([140_000_000, 140_000_000, 150_000_000]);
});

it('una búsqueda en dos renglones', () => {
  expect(resumenDeBusqueda({ tipo: 'APARTAMENTO', zonas: ['Chapinero'], ciudad: 'Bogotá', maximo_centavos: 200_000_000, mascotas: true })).toEqual({
    titulo: 'Apartamento en Chapinero, Bogotá',
    detalle: 'Hasta $2.000.000, que acepte mascotas',
  });
  // Como los manda el servidor: lo que no se pidió, en null.
  expect(resumenDeBusqueda({ tipo: null, zonas: [], ciudad: null, habitaciones_minimas: 2, mascotas: null })).toEqual({
    titulo: 'Un lugar en cualquier barrio',
    detalle: 'De 2 habitaciones o más',
  });
});
