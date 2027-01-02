// EA3 P2, lo puro: la frase, las zonas, un anuncio y su historia en palabras, y la última búsqueda.
import type { AnuncioPublico, HistoriaDelLugar, Zonas } from '../../api/portal';
import {
  codigoDeAnuncio,
  dondeQueda,
  entradasDelLugar,
  letreroDe,
  loQueSeSabe,
  medidasDe,
  rasgosDe,
  renglonesDe,
  resumenDelLugar,
  textoLibre,
  textoRespaldo,
} from '../anuncio';
import {
  CLAVE_ULTIMA_BUSQUEDA,
  leerBusqueda,
  leerUltimaBusqueda,
  olvidarBusqueda,
  ponerFiltros,
  ponerOrden,
  reiniciarBusqueda,
} from '../busqueda';
import { fraseDe } from '../frase';
import { alternarZona, detalleDeZona, estaPuesta, quitarZona, type Zona, zonasPara } from '../zonas';

const mockLlavero = new Map<string, string>();
let mockFalla = false;
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => {
    if (mockFalla) throw new Error('llavero');
    return mockLlavero.get(k) ?? null;
  },
  setItemAsync: async (k: string, v: string) => void mockLlavero.set(k, v),
  deleteItemAsync: async (k: string) => void mockLlavero.delete(k),
}));

const HOY = '2026-10-02';
const SIN_DATOS: AnuncioPublico = {
  codigo: 'K7M2QX9A',
  titulo: 'Apartaestudio',
  descripcion: null,
  tipo: 'APARTAMENTO',
  ciudad: 'Bogotá',
  localidad: null,
  barrio: null,
  fotos: [],
  metros_cuadrados: null,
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
  al_mes: { total_centavos: 100_000_000, renglones: [] },
  arrienda: 'Rodrigo',
};
const con = (datos: Partial<AnuncioPublico>): AnuncioPublico => ({ ...SIN_DATOS, ...datos });
const leida = (f: Parameters<typeof fraseDe>[0]) =>
  fraseDe(f).map((t) => [t.antes, t.texto, t.despues].filter(Boolean).join(' ')).join(' ');

describe('la frase', () => {
  it('abierta no inventa barrio ni valor', () => {
    expect(leida({})).toBe('Busco un lugar en cualquier barrio por cualquier valor que tenga…');
    expect(fraseDe({}).every((t) => !t.puesto)).toBe(true);
  });
  it('dice todo lo que se pide, también lo contrario', () => {
    expect(
      leida({
        tipo: 'APARTAMENTO',
        habitaciones_minimas: 2,
        zonas: ['Chapinero', 'Niza'],
        ciudad: 'Bogotá',
        maximo_centavos: 200_000_000,
        mascotas: true,
        sin_codeudor: true,
        amoblado: false,
      }),
    ).toBe(
      'Busco apartamento de 2 habitaciones o más en Chapinero o Niza, Bogotá hasta $2.000.000 en total que acepte mascotas, no esté amoblado y no pida codeudor',
    );
  });
  it('con muchas zonas no las nombra todas', () => {
    expect(leida({ zonas: ['A', 'B', 'C', 'D', 'E'] })).toContain('en A, B y 3 más');
    expect(leida({ ciudad: 'Tunja' })).toContain('en Tunja por');
  });
});

describe('las zonas', () => {
  const ZONAS: Zonas = {
    ciudades: [
      { nombre: 'Bogotá', anuncios: 9 },
      { nombre: 'Medellín', anuncios: 2 },
    ],
    localidades: [
      { nombre: 'Suba', ciudad: 'Bogotá', anuncios: 6 },
      { nombre: 'Chapinero', ciudad: 'Bogotá', anuncios: 3 },
      { nombre: 'Usme', ciudad: 'Bogotá', anuncios: 0 },
    ],
    barrios: [
      { nombre: 'Niza', ciudad: 'Bogotá', anuncios: 5 },
      { nombre: 'Chapinero', ciudad: 'Bogotá', anuncios: 1 },
      { nombre: 'Centro', ciudad: 'Medellín', anuncios: 2 },
    ],
  };
  const de = (nombre: string) => zonasPara(ZONAS, nombre)[0];

  it('sin escribir salen las que tienen algo; al escribir, sin importar tildes, también las vacías', () => {
    expect(zonasPara(ZONAS, '').map((z) => z.nombre)).toEqual(['Bogotá', 'Suba', 'Niza', 'Chapinero']);
    expect(zonasPara({ ...ZONAS, ciudades: ZONAS.ciudades.slice(0, 1) }, '').map((z) => z.nombre)).not.toContain('Bogotá');
    expect(zonasPara(ZONAS, 'chap')).toEqual([{ clase: 'localidad', nombre: 'Chapinero', ciudad: 'Bogotá', anuncios: 3 }]);
    expect(zonasPara(ZONAS, 'MEDELLIN ')[0].clase).toBe('ciudad');
    expect(detalleDeZona(de('usme'))).toBe('Localidad de Bogotá, ninguno por ahora');
    expect(detalleDeZona({ ...de('niza'), anuncios: 1 })).toBe('Barrio de Bogotá, 1 lugar');
  });
  it('varias de una ciudad llevan la ciudad; de dos ciudades, ninguna; al quitarlas queda abierta', () => {
    const niza = alternarZona({}, de('niza'));
    expect(niza).toEqual({ zonas: ['Niza'], ciudad: 'Bogotá' });
    const dos = alternarZona(niza, de('suba'));
    expect(dos).toEqual({ zonas: ['Niza', 'Suba'], ciudad: 'Bogotá' });
    expect(alternarZona(dos, de('centro'))).toEqual({ zonas: ['Niza', 'Suba', 'Centro'], ciudad: null });
    expect(alternarZona(niza, de('niza'))).toEqual({ zonas: [], ciudad: null });
    expect(quitarZona(dos, 'niza')).toEqual({ zonas: ['Suba'], ciudad: 'Bogotá' });
  });
  it('una ciudad entera quita sus barrios, y no se pasa de 20', () => {
    const medellin = de('medellin');
    expect(alternarZona({ zonas: ['Centro'], ciudad: 'Medellín' }, medellin)).toEqual({ zonas: [], ciudad: 'Medellín' });
    expect(estaPuesta({ ciudad: 'Medellín' }, medellin)).toBe(true);
    expect(alternarZona({ ciudad: 'Medellín' }, medellin)).toEqual({ zonas: [], ciudad: null });
    const llenas = { zonas: Array.from({ length: 20 }, (_, i) => `Z${i}`), ciudad: 'Bogotá' };
    expect(alternarZona(llenas, de('niza'))).toBe(llenas);
  });
  it('el mismo nombre en otra ciudad no sale marcado', () => {
    const otro: Zona = { clase: 'barrio', nombre: 'Centro', ciudad: 'Tunja', anuncios: 1 };
    expect(estaPuesta({ zonas: ['Centro'], ciudad: 'Medellín' }, otro)).toBe(false);
  });
});

describe('un anuncio', () => {
  it('lo que nadie respondió no se dice, ni como «No»', () => {
    expect(medidasDe(SIN_DATOS)).toEqual([]);
    expect(rasgosDe(SIN_DATOS)).toEqual([]);
    expect(textoRespaldo(null)).toBeNull();
    expect(resumenDelLugar(SIN_DATOS, HOY)).toBe('Libre ya');
    expect(dondeQueda(SIN_DATOS)).toBe('Bogotá');
  });
  it('lo que sí, con sus palabras', () => {
    const a = con({
      barrio: 'El Lago',
      localidad: 'Chapinero',
      metros_cuadrados: 42.5,
      numero_habitaciones: 1,
      numero_banos: 2,
      piso: 3,
      ascensor: false,
      acepta_mascotas: true,
      amoblado: false,
      parqueadero: 'APARTE',
      libre_desde: '2027-01-15',
    });
    expect(resumenDelLugar(a, HOY)).toBe('42,5 m², 1 habitación, libre el 15 de enero');
    expect(dondeQueda(a)).toBe('El Lago, Chapinero');
    expect(dondeQueda(a, { conCiudad: true })).toBe('El Lago, Chapinero, Bogotá');
    expect(medidasDe(a).map((m) => `${m.valor} ${m.nombre}`)).toEqual(['42,5 m² Área', '1 Habitación', '2 Baños']);
    expect(rasgosDe(a)).toEqual([
      { texto: 'Acepta mascotas', si: true },
      { texto: 'Sin amoblar', si: false },
      { texto: 'Parqueadero, se paga aparte', si: true },
      { texto: 'Sin ascensor, piso 3', si: false },
    ]);
    expect(rasgosDe(con({ piso: -1 }))).toEqual([{ texto: 'Sótano 1', si: true }]);
  });
  it('un valor que esta versión no conoce no la tumba', () => {
    expect(rasgosDe(con({ parqueadero: 'NUEVO' as never }))).toEqual([]);
    expect(textoRespaldo('NUEVO' as never)).toBeNull();
  });
  it('libre: ya, un día de este año o uno lejano con su año', () => {
    expect(textoLibre('2026-10-02', HOY)).toBe('Libre ya');
    expect(textoLibre('2026-10-03', HOY)).toBe('Libre el 3 de octubre');
    expect(textoLibre('2027-09-30', HOY)).toBe('Libre el 30 de septiembre de 2027');
  });
  it('cada valor dice de dónde sale; lo incluido y lo que no hay no son cero pesos', () => {
    const renglones = renglonesDe(
      {
        total_centavos: 160_000_000,
        renglones: [
          { concepto: 'ARRIENDO', valor_centavos: 160_000_000, incluido: false, origen: 'DECLARADO' },
          { concepto: 'ADMINISTRACION', valor_centavos: 0, incluido: false, origen: 'DECLARADO' },
          { concepto: 'SERVICIOS', valor_centavos: 0, incluido: true, origen: 'ESTIMADO' },
        ],
      },
      'Rodrigo',
    );
    expect(renglones.map((r) => [r.nombre, r.valor, r.deDonde])).toEqual([
      ['Arriendo', '$1.600.000', 'Lo dice Rodrigo'],
      ['Administración', 'No hay', 'Lo dice Rodrigo'],
      ['Servicios', 'Va en el arriendo', 'Lo dice Rodrigo'],
    ]);
  });
  it('el letrero de la foto sale solo si el servidor lo manda', () => {
    expect(letreroDe(SIN_DATOS, HOY)).toBeNull();
    expect(letreroDe(con({ con_historia: true, publicado_en: '2026-10-01T15:00:00Z' }), HOY)).toBe('Con historia');
    expect(letreroDe(con({ con_historia: false, publicado_en: '2026-10-01T15:00:00Z' }), HOY)).toBe('Nuevo aquí');
    expect(letreroDe(con({ publicado_en: '2026-09-20T15:00:00Z' }), HOY)).toBeNull();
  });
  it('el código de una dirección', () => {
    expect(['k7m2qx9a', ' K7M2QX9A ', 'no-es', '', undefined].map(codigoDeAnuncio)).toEqual([
      'K7M2QX9A',
      'K7M2QX9A',
      null,
      null,
      null,
    ]);
  });
});

describe('la historia', () => {
  const HISTORIA: HistoriaDelLugar = {
    sin_datos: false,
    arriendos: [
      { mes: '2026-08', meses: 13, con_paz_y_salvo: true, origen: 'REGISTRO' },
      { mes: '2025-07', meses: 1, con_paz_y_salvo: null, origen: 'REGISTRO' },
    ],
    arreglos: [
      { mes: '2026-09', dias: 0, tema: 'GAS', origen: 'REGISTRO' },
      { mes: null, dias: null, tema: 'NUEVO' as never, origen: 'REGISTRO' },
    ],
    quien_arrienda: { correo_comprobado: true, dias_promedio_en_resolver: 6, arriendos_con_paz_y_salvo: 1, origen: 'REGISTRO' },
  };
  it('lo último primero; sin paz y salvo no se dice nada', () => {
    expect(entradasDelLugar(HISTORIA).map((e) => [e.cuando, e.titulo, e.detalle])).toEqual([
      ['Septiembre de 2026', 'Un arreglo del gas', 'Se resolvió el mismo día'],
      ['Agosto de 2026', 'Terminó un arriendo', 'Duró 13 meses. Terminó con paz y salvo'],
      ['Julio de 2025', 'Terminó un arriendo', 'Duró cerca de un mes'],
      ['No se sabe cuándo', 'Un arreglo', undefined],
    ]);
  });
  it('de quien arrienda solo lo que se sabe', () => {
    expect(loQueSeSabe(HISTORIA.quien_arrienda)).toEqual([
      'Correo comprobado',
      'Resuelve los arreglos en 6 días, en promedio',
      '1 arriendo terminado con paz y salvo',
    ]);
    expect(
      loQueSeSabe({ correo_comprobado: false, dias_promedio_en_resolver: null, arriendos_con_paz_y_salvo: null, origen: 'REGISTRO' }),
    ).toEqual([]);
  });
});

describe('la última búsqueda', () => {
  beforeEach(() => {
    mockLlavero.clear();
    mockFalla = false;
    reiniciarBusqueda();
  });
  it('se recuerda sin lo vacío y vuelve al abrir la app', async () => {
    ponerFiltros('principal', { tipo: 'CASA', zonas: [], ciudad: null, maximo_centavos: 200_000_000 });
    ponerOrden('PRECIO');
    reiniciarBusqueda();
    expect(leerBusqueda()).toMatchObject({ principal: {}, leida: false });
    await leerUltimaBusqueda();
    expect(leerBusqueda()).toMatchObject({ principal: { tipo: 'CASA', maximo_centavos: 200_000_000 }, orden: 'PRECIO', leida: true });
  });
  it('sin ninguna, dañada o con el llavero caído empieza abierta', async () => {
    for (const texto of [null, '{', '{"filtros":{"tipo":"CASTILLO"},"orden":"NUEVOS"}']) {
      reiniciarBusqueda();
      if (texto) mockLlavero.set(CLAVE_ULTIMA_BUSQUEDA, texto);
      await leerUltimaBusqueda();
      expect(leerBusqueda()).toMatchObject({ principal: {}, leida: true });
    }
    reiniciarBusqueda();
    mockFalla = true;
    await leerUltimaBusqueda();
    expect(leerBusqueda().leida).toBe(true);
  });
  it('lo que la persona cambió mientras se leía manda', async () => {
    mockLlavero.set(CLAVE_ULTIMA_BUSQUEDA, '{"filtros":{"tipo":"CASA"},"orden":"NUEVOS"}');
    const leyendo = leerUltimaBusqueda();
    ponerFiltros('principal', { tipo: 'LOCAL' });
    await leyendo;
    expect(leerBusqueda().principal).toEqual({ tipo: 'LOCAL' });
  });
  it('el borrador de un aviso no se guarda ni toca la búsqueda', () => {
    ponerFiltros('principal', { tipo: 'CASA' });
    ponerFiltros('aviso', { tipo: 'LOCAL' });
    expect(leerBusqueda()).toMatchObject({ principal: { tipo: 'CASA' }, aviso: { tipo: 'LOCAL' } });
    expect(mockLlavero.get(CLAVE_ULTIMA_BUSQUEDA)).not.toContain('LOCAL');
  });
  it('al cerrar la cuenta no queda nada', async () => {
    ponerFiltros('principal', { tipo: 'CASA' });
    await olvidarBusqueda();
    expect(mockLlavero.size).toBe(0);
    expect(leerBusqueda()).toMatchObject({ principal: {}, aviso: {}, orden: 'NUEVOS' });
  });
});
