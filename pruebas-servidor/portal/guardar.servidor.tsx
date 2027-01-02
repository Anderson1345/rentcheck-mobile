// EA3 P4 contra el servidor de verdad: guardar y comparar, «Dilo con tus palabras», «Avísame» y «Mis búsquedas», con la
// respuesta perdida en cada envío y con el servidor lento.
import { quitarAnuncio } from '../../src/api/anuncios';
import { guardarAnuncio, listarBusquedas, listarGuardados } from '../../src/api/portal';
import { empezarAviso, leerBusqueda, ponerFiltros } from '../../src/portal/busqueda';
import { leerPendiente, olvidarPendiente } from '../../src/portal/pendiente';
import { arrendador, guardarEscenario, inquilino, type Persona } from '../personas';
import { marcar, propias, sql, tareasDiarias } from '../personas/comun';
import { type Publicado, publicado } from '../portal';
import { red } from '../red';
import { barrioNuevo, conHistoria, nadie, variosEn } from './lugares';

const barrio = barrioNuevo();
let rodrigo: Persona;
let lista: Publicado[];
let marta: Persona;
beforeAll(async () => {
  rodrigo = await arrendador('Rodrigo Ospina');
  lista = await variosEn(barrio, 3, rodrigo);
  conHistoria(lista[0]);
  marta = await inquilino('Marta Díaz');
});
beforeEach(() => {
  ponerFiltros('principal', {});
  empezarAviso({});
  olvidarPendiente();
});
afterEach(() => red.normal());

const envios = (desde: number) => red.peticiones.slice(desde).filter((p) => p.metodo !== 'GET');

it('guarda tres, marca dos y los compara; uno que se quita sigue en la lista y se puede quitar', async () => {
  for (const { codigo } of lista) await marta.pide(() => guardarAnuncio(codigo));
  await marta.abrir('/guardados', { deCero: true });
  expect(propias(marta).filter((l) => l.includes('guardados'))).toEqual(['GET /inquilino/guardados']);
  await marcar(marta, `comparar-${lista[0].codigo}`);
  await marcar(marta, `comparar-${lista[2].codigo}`);
  await marta.tocar('Comparar los 2');
  await marta.seguir();
  expect(marta.dice()).toContain('Lugar número 1 cuesta $20.000 menos al mes');
  expect(marta.dice()).toContain('1 arriendo, 3 arreglos');
  expect(marta.dice()).toContain('Nada registrado');
  expect(propias(marta).length).toBeLessThanOrEqual(4);

  await rodrigo.pide(() => quitarAnuncio(lista[2].anuncio.id));
  await marta.abrir(`/comparar?a=${lista[0].codigo}&b=${lista[2].codigo}`, { deCero: true });
  expect(marta.dice()).toContain('El segundo ya no está disponible');
  await marta.abrir('/guardados', { deCero: true });
  expect(marta.dice()).toContain('Ahora no está disponible');
  // Quedó quitado aunque la respuesta se perdió.
  red.cortarDespues(`DELETE /inquilino/guardados/${lista[2].codigo}`);
  await marta.tocar('Quitar');
  expect(marta.dice()).not.toContain('Lugar número 3');
  expect(await marta.pide(listarGuardados)).toHaveLength(2);
});

it('comparar funciona sin cuenta y desde un enlace', async () => {
  const t = nadie();
  await t.abrir(`/comparar?a=${lista[0].codigo}&b=${lista[1].codigo}`, { deCero: true, hayAnterior: false });
  expect(t.dice()).toContain('¿Cuál te conviene?');
  expect(t.dice()).toContain('Servicios, más o menos');
  await t.tocar('Volver');
  expect(t.salto).toEqual({ como: 'replace', a: '/buscar' });
});

it('lo dice con sus palabras: la cuenta se pide al enviar, y después corrige y busca así', async () => {
  const t = nadie();
  await t.abrir('/decirlo', { deCero: true });
  const texto = `Apartamento en ${barrio}, máximo dos millones con todo. Tengo un gato, y que quede cerca a un parque`;
  await t.escribir('Di qué buscas', texto);
  await t.tocar('enviar-decirlo');
  expect(t.salto?.a).toBe('/registro-inquilino');
  expect(leerPendiente()?.datos).toEqual({ texto });
  // Ya con su cuenta, sigue con ese texto.
  red.lenta(400);
  await marta.abrir('/decirlo', { deCero: true });
  red.normal();
  expect(marta.dice()).toContain('Entendí esto:');
  expect(leerBusqueda().dicha).toMatchObject({ tipo: 'APARTAMENTO', zonas: [barrio], maximo_centavos: 200_000_000, mascotas: true });
  expect(marta.dice()).toMatch(/no lo pude poner en la búsqueda: .*parque/);
  // La respuesta perdida no borra lo escrito, y repetir funciona.
  red.cortarDespues('POST /portal/entender');
  await marta.escribir('Di qué buscas', `Casa en ${barrio}`);
  await marta.tocar('enviar-decirlo');
  expect(marta.valorDe('Di qué buscas')).toBe(`Casa en ${barrio}`);
  await marta.tocar('enviar-decirlo');
  expect(leerBusqueda().dicha).toMatchObject({ tipo: 'CASA' });
  await marta.tocar('Buscar así');
  expect(leerBusqueda().principal).toMatchObject({ tipo: 'CASA' });
});

it('sin resultados: sube el máximo a uno que sí alcanza', async () => {
  ponerFiltros('principal', { zonas: [barrio], maximo_centavos: 100_000_000 });
  const t = nadie();
  await t.abrir('/buscar', { deCero: true });
  await t.tocar('Subir a $1.400.000');
  expect(t.dice()).toContain('2 lugares');
});

it('«Avísame»: con la respuesta perdida queda una sola; avisa lo nuevo y el aviso abre ese lugar', async () => {
  const p = await inquilino('Lucía Mora');
  const otro = barrioNuevo();
  empezarAviso({ zonas: [otro], ciudad: 'Bogotá' });
  await p.abrir('/avisame', { deCero: true });
  red.cortarDespues('POST /inquilino/busquedas');
  await p.tocar('Avísame');
  expect(p.hayBoton('Avísame')).toBe(true);
  await p.tocar('Avísame');
  expect(p.dice()).toContain('Te vamos a avisar');
  expect(await p.pide(listarBusquedas)).toHaveLength(1);

  const nuevo = await publicado(rodrigo, { barrio: otro, fotos: ['sala.jpg'] });
  await tareasDiarias();
  await p.abrir(`/mis-busquedas?anuncio=${nuevo.anuncio.id}`, { deCero: true });
  expect(p.salto).toEqual({ como: 'replace', a: `/anuncio/${nuevo.codigo}` });
  await p.abrir('/mis-busquedas', { deCero: true });
  expect(p.salto).toBeUndefined();
});

it('Mis búsquedas: cambia, apaga y borra, cada una con la respuesta perdida', async () => {
  const p = await inquilino('Lucía Mora');
  empezarAviso({ tipo: 'CASA', mascotas: true });
  await p.abrir('/avisame', { deCero: true });
  await p.tocar('Avísame');
  const [{ id }] = await p.pide(listarBusquedas);

  await p.abrir('/mis-busquedas', { deCero: true });
  await p.tocar('Cambiar: Casa en cualquier barrio');
  await p.seguir();
  expect(p.dice()).toContain('Cambia tu búsqueda');
  ponerFiltros('aviso', { tipo: 'LOCAL' });
  await p.calma();
  await marcar(p, 'frecuencia-UNA_VEZ_AL_DIA');
  red.cortarDespues('PATCH');
  await p.tocar('Guardar los cambios');
  await p.tocar('Guardar los cambios');
  const [cambiada] = await p.pide(listarBusquedas);
  expect(cambiada).toMatchObject({ id, frecuencia: 'UNA_VEZ_AL_DIA', filtros: { tipo: 'LOCAL', mascotas: null } });

  await p.abrir('/mis-busquedas', { deCero: true });
  red.cortarDespues('PATCH');
  await p.tocar(`encender-${id}`);
  // Quedó apagada aunque no se supo: lo que se ve es lo que quedó.
  expect(p.opcion('Avisarme: Local en cualquier barrio')?.props.accessibilityState.checked).toBe(false);
  await p.tocar('Borrar: Local en cualquier barrio');
  red.cortarDespues('DELETE');
  const desde = red.peticiones.length;
  await p.tocar('borrar-busqueda');
  expect(await p.pide(listarBusquedas)).toHaveLength(0);
  if (p.porId('borrar-busqueda')) await p.tocar('borrar-busqueda');
  expect(p.dice()).toContain('Todavía no tienes búsquedas');
  expect(envios(desde).length).toBeLessThanOrEqual(2);
});

it('con cinco, la sexta lleva a Mis búsquedas; deja el escenario para el visor', async () => {
  const p = await inquilino('Marta Díaz');
  const pedidas = [
    { tipo: 'APARTAMENTO', zonas: ['Chapinero'], ciudad: 'Bogotá', maximo_centavos: 200_000_000, mascotas: true },
    { tipo: 'HABITACION', zonas: ['Teusaquillo'], ciudad: 'Bogotá', maximo_centavos: 90_000_000 },
    { tipo: 'CASA' },
    { tipo: 'LOCAL' },
    { tipo: 'PARQUEADERO' },
    { mascotas: true },
  ] as const;
  for (const filtros of pedidas) {
    empezarAviso({ ...filtros, zonas: 'zonas' in filtros ? [...filtros.zonas] : [] });
    await p.abrir('/avisame', { deCero: true });
    await p.tocar('Avísame');
  }
  expect(p.dice()).toContain('hasta 5 búsquedas');
  await p.tocar('Ver mis búsquedas');
  expect(p.salto?.a).toBe('/mis-busquedas');
  sql(`update "BusquedaGuardada" set activa = false where tipo = 'HABITACION' and inquilino_id = (select inquilino_id from "BusquedaGuardada" where id = '${(await p.pide(listarBusquedas))[0].id}')`);
  for (const l of lista.slice(0, 2)) await p.pide(() => guardarAnuncio(l.codigo));
  const cerrado = await publicado(rodrigo, { barrio, fotos: ['sala.jpg'], titulo: 'Apartamento remodelado' });
  await p.pide(() => guardarAnuncio(cerrado.codigo));
  await rodrigo.pide(() => quitarAnuncio(cerrado.anuncio.id));
  guardarEscenario('guardar', {
    anonimo: { rutas: ['/decirlo', '/avisame', `/comparar?a=${lista[0].codigo}&b=${lista[1].codigo}`, `/comparar?a=${lista[0].codigo}&b=ZZZZ9999`] },
    busca: { de: p, rutas: ['/guardados', '/mis-busquedas', '/mas'] },
    vacia: { de: await inquilino('Nueva Persona'), rutas: ['/guardados', '/mis-busquedas'] },
    arrienda: { de: rodrigo, rutas: ['/avisame'] },
  });
});
