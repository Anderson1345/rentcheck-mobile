import type { ContratoResumen } from '../../api/contratos';
import { ACCIONES, ACCIONES_INQUILINO, MOMENTOS, queSePueden } from '../acciones';
import { hallar, seBusca } from '../buscar';

const arrendador = (texto: string) => hallar(texto, ACCIONES, (a) => `${a.nombre} ${a.palabras}`).map((a) => a.nombre);
const inquilino = (texto: string) =>
  hallar(texto, ACCIONES_INQUILINO, (a) => `${a.nombre} ${a.palabras}`).map((a) => a.nombre);

describe('buscar en el celular', () => {
  it.each([
    ['sacar', 'Terminar el contrato'],
    ['desocupar', 'Terminar el contrato'],
    ['aumento', 'Subir el arriendo'],
    ['IPC', 'Subir el arriendo'],
    ['prorroga', 'Alargarlo'],
    ['quién me debe', 'Cobrar'],
    ['quiero sacar a mi inquilino', 'Terminar el contrato'],
    ['efectivo', 'Anotar un pago'],
    ['se daño', 'Ver los pendientes'],
    ['acueducto', 'Hoja para la empresa'],
    ['cédula', 'Corregir un dato'],
    ['cedula', 'Corregir un dato'],
    ['certificado', 'Paz y salvo'],
    ['publicar', 'Publicar un anuncio'],
    ['letrero', 'Mis anuncios'],
    ['se me desocupa', 'Publicar un anuncio'],
    ['cita', 'Quién preguntó'],
  ])('quien arrienda escribe «%s» y encuentra «%s»', (texto, nombre) => {
    expect(arrendador(texto)).toContain(nombre);
  });

  it.each([
    ['comprobante', 'Pagar'],
    ['gotea', 'Avisar un daño'],
    ['factura', 'Servicios'],
    ['mudarme', 'Me quiero ir'],
    ['papel', 'Leer el contrato'],
    ['busco apartamento', 'Buscar arriendo'],
    ['cita', 'Mensajes'],
    ['avísame', 'Mis búsquedas'],
  ])('quien vive ahí escribe «%s» y encuentra «%s»', (texto, nombre) => {
    expect(inquilino(texto)).toContain(nombre);
  });

  it('todas las palabras tienen que casar, por su comienzo', () => {
    const cosas = ['Camilo Pardo Apto 302', 'Camila Ruiz Local 1', 'Zoe Paz'];
    const busca = (t: string) => hallar(t, cosas, (x) => x);
    expect(busca('cami')).toEqual([cosas[0], cosas[1]]);
    expect(busca('CAMI 302')).toEqual([cosas[0]]);
    expect(busca('local 1')).toEqual([cosas[1]]);
    expect(busca('milo')).toEqual([]);
    expect(hallar('cami', cosas, (x) => x, 1)).toHaveLength(1);
  });

  it('una letra suelta o puros signos no buscan nada', () => {
    for (const texto of ['', '  ', 'a', '¿?', 'a e']) {
      expect(seBusca(texto)).toBe(false);
      expect(hallar(texto, ['a e'], (x) => x)).toEqual([]);
    }
  });
});

describe('la tabla de acciones', () => {
  it('seis momentos, y ninguno con más de cuatro puertas', () => {
    expect(MOMENTOS).toHaveLength(6);
    for (const m of MOMENTOS) {
      const suyas = ACCIONES.filter((a) => a.momento === m.clave).length;
      expect(suyas).toBeGreaterThan(0);
      expect(suyas).toBeLessThanOrEqual(4);
    }
    expect(ACCIONES_INQUILINO.filter((a) => a.puerta)).toHaveLength(6);
  });

  it('sin portal no sale nada de publicar, buscar ni conversar', () => {
    for (const lista of [ACCIONES, ACCIONES_INQUILINO]) {
      const sin = queSePueden<(typeof lista)[number]>(lista, false);
      expect(sin.map((a) => a.clave).join()).not.toMatch(/anuncio|publicar|interesados|bloqueados|guardados|busquedas|mensajes/);
      expect(queSePueden<(typeof lista)[number]>(lista, true)).toHaveLength(lista.length);
      // Ninguna es una puerta: «¿Qué quieres hacer?» se ve igual con portal y sin él.
      expect(lista.filter((a) => a.delPortal && (('puerta' in a && a.puerta) || ('momento' in a && a.momento)))).toEqual([]);
    }
  });

  it('las claves no se repiten', () => {
    for (const lista of [ACCIONES, ACCIONES_INQUILINO, MOMENTOS])
      expect(new Set(lista.map((x) => x.clave)).size).toBe(lista.length);
  });

  it('cobrar es solo a quien debe, y la hoja de la empresa solo de vivienda', () => {
    const contrato = (c: Partial<ContratoResumen>) =>
      ({ estado: 'ACTIVO', estado_pago: 'AL_DIA', tipo_plantilla: 'LOCAL_COMERCIAL', ...c }) as ContratoResumen;
    const aplica = (clave: string, c: Partial<ContratoResumen>) => {
      const a = ACCIONES.find((x) => x.clave === clave);
      return a?.necesita === 'arriendo' ? a.aplica?.(contrato(c)) : undefined;
    };
    expect(aplica('cobrar', {})).toBe(false);
    expect(aplica('cobrar', { estado_pago: 'EN_MORA' })).toBe(true);
    expect(aplica('empresa', {})).toBe(false);
    expect(aplica('empresa', { tipo_plantilla: 'VIVIENDA_URBANA_LEY_820' })).toBe(true);
    expect(aplica('empresa', { tipo_plantilla: 'VIVIENDA_URBANA_LEY_820', estado: 'VENCIDO' })).toBe(false);
  });
});
