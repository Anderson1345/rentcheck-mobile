// EA3 P2 contra el servidor de verdad: buscar sin cuenta, filtrar, pasar de página, ver un anuncio, sus fotos y su historia, y
// guardarlo. También con quien arrienda, desde un enlace, con el servidor lento y con la red cortada.
import { cerrarConversacion } from '../../src/api/conversaciones';
import { quitarAnuncio } from '../../src/api/anuncios';
import { listarGuardados } from '../../src/api/portal';
import { leerBusqueda, ponerFiltros, ponerOrden } from '../../src/portal/busqueda';
import { leerPendiente, olvidarPendiente } from '../../src/portal/pendiente';
import { arrendador, guardarEscenario, inquilino, pareja, type Persona } from '../personas';
import { marcar, propias, sql, tocarYa, vuelveLaSenal } from '../personas/comun';
import { pregunta, type Publicado, publicado } from '../portal';
import { red } from '../red';
import type { Telefono } from '../telefono';
import { barrioNuevo, conHistoria, nadie, variosEn } from './lugares';

const barrio = barrioNuevo();
let rodrigo: Persona;
let lista: Publicado[];
/** Publicado y quitado: una prueba lo vuelve a publicar mientras alguien mira. */
let aparte: Publicado;
let marta: Persona;
beforeAll(async () => {
  rodrigo = await arrendador('Rodrigo Ospina');
  lista = await variosEn(barrio, 22, rodrigo);
  aparte = await publicado(rodrigo, { barrio, fotos: ['sala.jpg'] });
  await rodrigo.pide(() => quitarAnuncio(aparte.anuncio.id));
  conHistoria(lista[0]);
  marta = await inquilino('Marta Díaz');
});
beforeEach(() => {
  ponerFiltros('principal', { zonas: [barrio] });
  ponerOrden('NUEVOS');
  olvidarPendiente();
});
afterEach(() => red.normal());

const pedidasA = (quien: Telefono, donde: string) => quien.peticiones.filter((p) => p.ruta.startsWith(donde)).length;
const codigosVistos = (quien: Telefono) => [
  ...new Set(
    (quien.raiz?.root.findAll((n) => /^anuncio-[A-Z0-9]+$/.test(String(n.props.testID))) ?? []).map((n) =>
      String(n.props.testID).slice(8),
    ),
  ),
];

describe('sin cuenta', () => {
  it('busca, pasa de página sin repetir, ordena y abre un anuncio', async () => {
    const t = nadie();
    await t.abrir('/buscar', { deCero: true });
    expect(t.dice()).toContain('22 lugares');
    expect(propias(t as Persona).sort()).toEqual(['GET /auth/capacidades', `GET /portal/anuncios?zonas=${encodeURIComponent(barrio)}&orden=NUEVOS`]);
    expect(t.peticiones.some((p) => p.ruta.startsWith('/inquilino'))).toBe(false);
    expect(codigosVistos(t)).toEqual(lista.map((l) => l.codigo).reverse().slice(0, 20));
    await t.tocar('Ver más lugares');
    expect(codigosVistos(t)).toEqual(lista.map((l) => l.codigo).reverse());
    expect(t.hayBoton('Ver más lugares')).toBe(false);

    await t.tocar('Ordenar');
    await t.tocar('orden-PRECIO');
    expect(codigosVistos(t)).toEqual(lista.map((l) => l.codigo).slice(0, 20));
    expect(t.dice()).toContain('$1.330.000 al mes, con todo'.split(' al')[0]);
    await t.tocar(`anuncio-${lista[0].codigo}`);
    expect(t.salto).toEqual({ como: 'push', a: `/anuncio/${lista[0].codigo}` });
  });

  it('si publican otro mientras pasa de página, nada se repite ni se salta', async () => {
    const t = nadie();
    await t.abrir('/buscar', { deCero: true });
    // La pantalla sigue abierta: por eso se publica con una copia de lo que ya estaba, directo en la base.
    sql(`update "Anuncio" set estado = 'PUBLICADO', cerrado_en = null, motivo_cierre = null, creado_en = now() where id = '${aparte.anuncio.id}'`);
    await t.tocar('Ver más lugares');
    expect(codigosVistos(t)).toEqual(lista.map((l) => l.codigo).reverse());
    sql(`update "Anuncio" set estado = 'CERRADO', cerrado_en = now(), motivo_cierre = 'LO_QUITO' where id = '${aparte.anuncio.id}'`);
  });

  it('con un cursor que ya no sirve empieza desde el principio', async () => {
    const t = nadie();
    await t.abrir('/buscar', { deCero: true });
    const [consulta] = t.cliente.getQueryCache().findAll({ queryKey: ['portal', 'publico', 'lista'] });
    const datos = consulta.state.data as { pages: { siguiente_cursor: string }[] };
    consulta.setData({ ...datos, pages: [{ ...datos.pages[0], siguiente_cursor: 'danado' }] });
    await t.tocar('Ver más lugares');
    expect(codigosVistos(t)).toHaveLength(20);
    expect(t.dice()).not.toContain('La lista cambió');
    await t.tocar('Ver más lugares');
    expect(codigosVistos(t)).toHaveLength(22);
  });

  it('los filtros: barrio con buscador, valor escrito y lo que se pide; lo que da igual no se manda', async () => {
    const t = nadie();
    await t.abrir('/buscar', { deCero: true });
    await t.tocar('frase-valor');
    await t.seguir();
    expect(t.textos().indexOf('¿Hasta cuánto al mes, con todo?')).toBeLessThan(t.textos().indexOf('¿Qué buscas?'));
    await t.tocar('valor-OTRO');
    await t.escribir('Hasta este valor', '1.340.000');
    await t.tocar('tipo-APARTAMENTO');
    await t.tocar('varias-mascotas');
    await t.tocar(`Quitar ${barrio}`);
    await t.escribir('Busca un barrio o una localidad', barrio.toLowerCase().slice(0, 9));
    await t.tocar(`zona-barrio-${barrio}`);
    await t.tocar('Ver los lugares');
    expect(t.salto?.como).toBe('back');
    await t.abrir('/buscar');
    const { ruta } = red.ultima('GET /portal/anuncios')!;
    expect(decodeURIComponent(ruta).split('?')[1].split('&').sort()).toEqual(
      ['ciudad=Bogotá', 'mascotas=true', 'maximo_centavos=134000000', 'orden=NUEVOS', 'tipo=APARTAMENTO', `zonas=${barrio}`],
    );
    expect(codigosVistos(t)).toEqual([lista[1].codigo, lista[0].codigo]);
  });

  it('sin resultados lo dice, con el más barato, y se puede cambiar', async () => {
    ponerFiltros('principal', { zonas: [barrio], maximo_centavos: 100 });
    const t = nadie();
    await t.abrir('/buscar', { deCero: true });
    expect(t.dice()).toContain('No hay nada así por ahora');
    expect(t.dice()).toContain('$1.330.000 al mes, con todo');
    await t.tocar('Avísame cuando salga');
    expect(t.salto?.a).toBe('/avisame');
    expect(leerBusqueda().aviso).toEqual({ zonas: [barrio], maximo_centavos: 100 });
    await t.abrir('/buscar');
    await t.tocar('Cambiar la búsqueda');
    expect(t.salto?.a).toBe('/filtros');
  });

  it('abre un anuncio desde un enlace, sin nada detrás: total, de dónde sale, lugar e historia', async () => {
    const t = nadie();
    await t.abrir(`/anuncio/${lista[0].codigo.toLowerCase()}`, { deCero: true, hayAnterior: false });
    const dice = t.dice();
    for (const texto of [
      'Lugar número 1',
      'Libre ya',
      '$1.330.000',
      'Lo dice Rodrigo',
      'Es un estimado, puede variar',
      'Aquí no te pueden pedir depósito',
      'Acepta mascotas',
      'Sin parqueadero',
      'La dirección te llega al confirmar la visita.',
      'Terminó un arriendo',
      'Lo arrienda Rodrigo',
    ]) expect(dice).toContain(texto);
    expect(dice).not.toContain(lista[0].direccion);
    expect(dice).not.toContain('Ospina');
    // El anuncio, su historia y si el portal está activo: una vez cada uno.
    expect(propias(t as Persona).sort()).toEqual([
      'GET /auth/capacidades',
      `GET /portal/anuncios/${lista[0].codigo}`,
      `GET /portal/anuncios/${lista[0].codigo}/historia`,
    ]);
    await t.tocar('Volver');
    expect(t.salto).toEqual({ como: 'replace', a: '/buscar' });
    await t.tocar('Preguntar o pedir visita');
    expect(t.salto?.a).toBe(`/anuncio/${lista[0].codigo}/preguntar`);
    await t.tocar('Ver toda la historia');
    await t.seguir();
    expect(t.dice()).toContain('Sin nombres');
    expect(t.textos().filter((x) => x.startsWith('Un arreglo'))).toHaveLength(3);
    expect(t.dice()).not.toContain('Persona Inventada');
    await t.abrir(`/anuncio/${lista[0].codigo}/fotos`, { deCero: true });
    expect(t.dice()).toContain('Las fotos');
  });

  it('el corazón pide la cuenta y recuerda cuál era', async () => {
    const t = nadie();
    await t.abrir('/buscar', { deCero: true });
    await t.tocar(`corazon-${lista[3].codigo}`);
    expect(t.salto?.a).toBe('/registro-inquilino');
    expect(leerPendiente()).toMatchObject({ para: 'guardar', ruta: '/buscar', datos: { codigo: lista[3].codigo } });
  });

  it('uno arrendado, uno quitado, uno inventado y un enlace que no es: cada uno dice qué pasó', async () => {
    const otro = await publicado(rodrigo, { barrio: barrioNuevo(), fotos: ['sala.jpg'] });
    const t = nadie();
    await t.abrir(`/anuncio/${otro.codigo}`, { deCero: true });
    await rodrigo.pide(() => quitarAnuncio(otro.anuncio.id));
    await t.abrir(`/anuncio/${otro.codigo}`, { deCero: true });
    expect(t.dice()).toContain('Ya no está disponible');
    sql(`update "Anuncio" set motivo_cierre = 'SE_ARRENDO' where id = '${otro.anuncio.id}'`);
    await t.abrir(`/anuncio/${otro.codigo}`, { deCero: true });
    expect(t.dice()).toContain('Ya se arrendó');
    await t.tocar('Buscar parecidos');
    expect(t.salto).toEqual({ como: 'dismissTo', a: '/buscar' });
    await t.abrir('/anuncio/ZZZZ9999', { deCero: true });
    expect(t.dice()).toContain('Ya no está disponible');
    await t.abrir('/anuncio/no-es', { deCero: true });
    expect(t.dice()).toContain('Ese enlace no es de un anuncio');
    expect(pedidasA(t, '/portal/anuncios')).toBe(0);
  });

  it('con la red cortada se reintenta; con el servidor lento llega', async () => {
    const t = nadie();
    red.apagar();
    await t.abrir('/buscar', { deCero: true, calma: false });
    await vuelveLaSenal(t as Persona);
    expect(t.dice()).toContain('22 lugares');
    red.lenta(900);
    await t.abrir(`/anuncio/${lista[2].codigo}`, { deCero: true });
    expect(t.dice()).toContain('Lugar número 3');
  });
});

describe('con la cuenta de quien busca', () => {
  it('guarda, se devuelve si falla, y el anuncio y la lista dicen lo mismo', async () => {
    await marta.abrir('/buscar-arriendo', { deCero: true });
    const esta = (codigo: string) =>
      marta.raiz?.root.findAll((n) => n.props.testID === `corazon-${codigo}` && n.props.accessibilityState)[0]?.props
        .accessibilityState.selected;
    const { codigo } = lista[21];
    await marta.tocar(`corazon-${codigo}`);
    expect(esta(codigo)).toBe(true);
    expect((await marta.pide(listarGuardados)).map((g) => g.codigo)).toEqual([codigo]);
    // Llegó y quedó, pero la respuesta se perdió: lo que se ve es lo que quedó.
    red.cortarDespues(`DELETE /inquilino/guardados/${codigo}`);
    await marta.tocar(`corazon-${codigo}`);
    expect(esta(codigo)).toBe(false);
    // Nunca llegó: se devuelve.
    red.cortarAntes(`POST /inquilino/guardados/${codigo}`);
    await marta.tocar(`corazon-${codigo}`);
    expect(esta(codigo)).toBe(false);
    expect(marta.dice()).toMatch(/No hay conexión|no se envió|No pudimos/);
    // Dos toques seguidos, un solo envío.
    red.lenta(200);
    const antes = red.peticiones.length;
    await tocarYa(marta, `corazon-${codigo}`, 2);
    await marta.calma();
    expect(red.peticiones.slice(antes).filter((p) => p.metodo !== 'GET')).toHaveLength(1);
    red.normal();
    await marta.abrir(`/anuncio/${codigo}`);
    expect(marta.hayBoton('Preguntar o pedir visita')).toBe(true);
    expect(marta.raiz?.root.findAllByProps({ accessibilityLabel: 'Quitar de guardados: Lugar número 22' }).length).toBeGreaterThan(0);
  });

  it('si ya preguntó, el botón lleva a esa conversación; y si la cerró, también', async () => {
    const otra = await inquilino('Lucía Mora');
    const { id } = await pregunta(otra, lista[5].codigo);
    await otra.abrir(`/anuncio/${lista[5].codigo}`, { deCero: true });
    await otra.tocar('Ver la conversación');
    expect(otra.salto?.a).toEqual({ pathname: '/charla/[id]', params: { id } });
    await otra.pide(() => cerrarConversacion('inquilino', id));
    await otra.abrir(`/anuncio/${lista[5].codigo}`, { deCero: true });
    expect(otra.hayBoton('Ver la conversación') || otra.hayBoton('Preguntar o pedir visita')).toBe(true);
  });

  it('la pública lleva a la pestaña; sin contrato no repite Guardados y Mensajes, con contrato sí los trae', async () => {
    await marta.abrir('/buscar');
    expect(marta.salto).toEqual({ como: 'replace', a: '/buscar-arriendo' });
    await marta.abrir('/buscar-arriendo', { deCero: true });
    expect(marta.textos().filter((t) => t === 'Guardados')).toHaveLength(1);
    const { i } = await pareja();
    await i.abrir('/buscar-arriendo', { deCero: true });
    await i.tocar('Mensajes');
    expect(i.salto?.a).toBe('/mensajes');
    guardarEscenario('buscar', {
      anonimo: {
        rutas: [
          '/',
          '/buscar',
          '/filtros',
          `/anuncio/${lista[0].codigo}`,
          `/anuncio/${lista[0].codigo}/fotos`,
          `/anuncio/${lista[0].codigo}/historia`,
          '/anuncio/ZZZZ9999',
        ],
      },
      busca: { de: marta, rutas: ['/buscar-arriendo', `/anuncio/${lista[21].codigo}`] },
      vive: { de: i, rutas: ['/buscar-arriendo'] },
      arrienda: { de: rodrigo, rutas: ['/buscar', `/anuncio/${lista[0].codigo}`] },
    });
  });
});

it('quien arrienda ve el anuncio y la lista, sin guardar, preguntar ni reportar; «Volver» va a su inicio', async () => {
  await rodrigo.abrir(`/anuncio/${lista[1].codigo}`, { deCero: true, hayAnterior: false });
  expect(rodrigo.dice()).toContain('Lugar número 2');
  for (const boton of ['Preguntar o pedir visita', 'Reportar este anuncio']) expect(rodrigo.hayBoton(boton)).toBe(false);
  expect(rodrigo.raiz?.root.findAllByProps({ testID: 'corazon' })).toHaveLength(0);
  await rodrigo.tocar('Volver');
  expect(rodrigo.salto).toEqual({ como: 'replace', a: '/panel' });
  await rodrigo.abrir('/buscar', { deCero: true, hayAnterior: false });
  expect(rodrigo.dice()).toContain('22 lugares');
  for (const boton of ['Entrar', 'Decirlo', 'avisame']) expect(rodrigo.hayBoton(boton) || Boolean(rodrigo.porId(boton))).toBe(false);
  await rodrigo.tocar('Volver');
  expect(rodrigo.salto).toEqual({ como: 'replace', a: '/panel' });
});

it('las zonas del servidor se escogen con su casilla', async () => {
  const t = nadie();
  ponerFiltros('principal', {});
  await t.abrir('/filtros', { deCero: true });
  await t.escribir('Busca un barrio o una localidad', 'chapi');
  await marcar(t as Persona, 'Chapinero');
  await t.tocar('Ver los lugares');
  expect(leerBusqueda().principal).toEqual({ zonas: ['Chapinero'], ciudad: 'Bogotá' });
});
