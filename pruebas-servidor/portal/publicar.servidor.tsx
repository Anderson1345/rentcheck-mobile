// EA3 P1 contra el servidor de verdad: publicar con la ficha completa y con cosas por llenar, la respuesta que se pierde, el
// texto con un celular y las fotos tomadas con alguien viviendo ahí.
import { obtenerAnuncioDeUnidad } from '../../src/api/anuncios';
import { actualizarFicha, actualizarFotoFicha, obtenerFicha, subirFotoFicha } from '../../src/api/ficha';
import { actualizarUnidad, obtenerInmueble } from '../../src/api/inmuebles';
import { darAvisoNoRenovacion } from '../../src/api/contratos';
import { obtenerPerfil } from '../../src/api/perfil';
import { archivo } from '../archivos';
import { arrendador, clave, contrato, lugar, type Persona } from '../personas';
import { listaParaPublicar, type Publicable, publicado } from '../portal';
import { red } from '../red';
import { anunciosDe, elAnuncio, enAnuncio, enUnidad, loQuePidio } from './publicar';

jest.setTimeout(180_000);
afterEach(() => red.normal());

const PUBLICAR = /^POST \/inmuebles\/.*\/anuncio$/;
const publicaciones = () => red.peticiones.filter((p) => PUBLICAR.test(`${p.metodo} ${p.ruta}`));

describe('con la ficha completa', () => {
  let a: Persona;
  let u: Publicable;
  beforeAll(async () => {
    a = await arrendador('Rosalba Díaz');
    u = await listaParaPublicar(a);
  });

  it('son dos toques: Publicar anuncio, así lo verán y Publicar', async () => {
    await a.abrir(enUnidad(u), { deCero: true });
    expect(a.dice()).toContain('Está libre');
    expect(a.hayBoton('Ya tengo a quién arrendarle')).toBe(true);
    expect(a.hayBoton('Ya le arriendo a alguien')).toBe(true);
    // La ficha no se pide: lo que falta ya viene con el anuncio.
    expect(loQuePidio(a)).toEqual([
      `GET /inmuebles/${u.inmuebleId}`,
      'GET /contratos',
      'GET /arrendadores/panel',
      `GET /inmuebles/${u.inmuebleId}/unidades/${u.unidadId}/anuncio`,
    ]);
    await a.tocar('Publicar anuncio');
    expect(a.salto).toEqual({ como: 'push', a: enUnidad(u, 'vista-previa') });
    await a.seguir();
    const dice = a.dice();
    expect(dice).toContain('Apartamento de 2 habitaciones');
    expect(dice).toContain('Niza, Suba, Bogotá');
    expect(dice).toContain('Pagarías al mes, con todo');
    expect(dice).toContain('$1.330.000');
    expect(dice).toContain('Lo dice Rosalba');
    expect(dice).toContain('Es un estimado, puede variar');
    expect(dice).not.toContain(u.direccion);
    await a.tocar('Publicar');
    const [nuevo, ...mas] = await anunciosDe(a, u.unidadId);
    expect(mas).toEqual([]);
    expect(a.salto).toEqual({ como: 'push', a: enAnuncio(nuevo.id, 'publicado') });
    await a.seguir();
    expect(a.dice()).toContain('Ya está publicado');
    await a.tocar('Ver mi anuncio');
    await a.seguir();
    expect(a.dice()).toContain('Publicado hoy');
    expect(a.dice()).toContain('Todavía nadie ha preguntado');
  });

  it('la unidad dice cómo va y lleva a Mi anuncio; lo que falta ya no se abre', async () => {
    const [{ id }] = await anunciosDe(a, u.unidadId);
    await a.abrir(enUnidad(u), { deCero: true });
    expect(a.dice()).toContain('Publicado');
    await a.tocar('Ver mi anuncio');
    expect(a.salto?.a).toEqual(enAnuncio(id));
    await a.abrir(enUnidad(u, 'publicar'), { deCero: true });
    expect(a.salto).toEqual({ como: 'redirect', a: enAnuncio(id) });
  });

  it('publicar otra vez desde una pantalla vieja abre el que ya hay', async () => {
    const otro = await listaParaPublicar(a);
    await a.abrir(enUnidad(otro, 'vista-previa'), { deCero: true });
    const { anuncio } = await publicadoPor(a, otro);
    await a.tocar('publicar');
    expect(a.salto).toEqual({ como: 'replace', a: enAnuncio(anuncio) });
    expect(await anunciosDe(a, otro.unidadId)).toHaveLength(1);
  });
});

/** Desde otro teléfono, con la pantalla de este abierta. */
async function publicadoPor(a: Persona, u: Publicable) {
  const { publicarAnuncio } = jest.requireActual<typeof import('../../src/api/anuncios')>('../../src/api/anuncios');
  const nuevo = await publicarAnuncio(u.inmuebleId, u.unidadId, {}, clave());
  return { anuncio: nuevo.id };
}

describe('la red falla', () => {
  it('se pierde la respuesta de publicar: la app ve que quedó, y es uno solo', async () => {
    const a = await arrendador();
    const u = await listaParaPublicar(a);
    await a.abrir(enUnidad(u, 'vista-previa'), { deCero: true });
    red.olvidar();
    red.cortarDespues(PUBLICAR);
    await a.tocar('publicar');
    const anuncios = await anunciosDe(a, u.unidadId);
    expect(anuncios).toHaveLength(1);
    expect(a.salto).toEqual({ como: 'push', a: enAnuncio(anuncios[0].id, 'publicado') });
    expect(publicaciones()).toHaveLength(1);
  });

  it('se corta antes de llegar: lo escrito sigue, y repetir usa la misma clave', async () => {
    const a = await arrendador();
    const u = await listaParaPublicar(a);
    await a.abrir(enUnidad(u, 'vista-previa'), { deCero: true });
    await a.tocar('Cambiar algo');
    await a.escribir('Título (opcional)', 'Con buena luz');
    await a.tocar('Listo');
    expect(a.dice()).toContain('Con buena luz');
    red.olvidar();
    red.cortarAntes(PUBLICAR);
    await a.tocar('publicar');
    expect(a.hayBoton('Publicar')).toBe(true);
    expect(a.dice()).toContain('Con buena luz');
    red.lenta(300);
    await a.tocar('publicar');
    const claves = publicaciones().map((p) => p.encabezados['Idempotency-Key']);
    expect(claves).toHaveLength(2);
    expect(new Set(claves).size).toBe(1);
    const [nuevo] = await anunciosDe(a, u.unidadId);
    expect(nuevo.titulo_escrito).toBe('Con buena luz');
  });
});

describe('con cosas por llenar', () => {
  it('cada cosa lleva a su campo, y al volver ya no sale', async () => {
    const a = await arrendador();
    const { inmueble, unidad } = await lugar(a);
    const u = { inmuebleId: inmueble.id, unidadId: unidad.id };
    await a.abrir(enUnidad(u), { deCero: true });
    await a.tocar('Publicar anuncio');
    expect(a.salto?.a).toEqual(enUnidad(u, 'publicar'));
    await a.seguir();
    const { faltan } = await a.pide(() => obtenerAnuncioDeUnidad(u.inmuebleId, u.unidadId));
    expect(faltan).toContain('canon_base_centavos');
    for (const falta of faltan) expect(a.porId(`falta-${falta}`)).toBeDefined();
    expect(a.dice()).toContain(`Te faltan ${faltan.length} datos`);

    // El precio se escribe en los datos de la unidad.
    await a.tocar('falta-canon_base_centavos');
    await a.seguir();
    await a.escribir('Arriendo que pides', '900000');
    await a.tocar('Guardar');
    expect(a.salto?.como).toBe('back');
    await a.abrir(enUnidad(u, 'publicar'));
    expect(a.porId('falta-canon_base_centavos')).toBeUndefined();
    expect(a.dice()).toContain('Arriendo de $900.000');

    // El resto, en la ficha: el que se tocó va de primero.
    await a.tocar('falta-servicios_incluidos');
    expect(a.salto?.a).toEqual(enUnidad(u, 'ficha', { campo: 'servicios_incluidos' }));
    await a.seguir();
    expect(a.textos().indexOf('Agua, luz, gas e internet')).toBeLessThan(a.textos().indexOf('Piso'));

    await a.pide(async () => {
      await actualizarUnidad(u.inmuebleId, u.unidadId, {
        metros_cuadrados: 50,
        numero_habitaciones: 1,
        numero_banos: 1,
        ocupantes_maximos: 2,
      });
      await actualizarFicha(u.inmuebleId, u.unidadId, {
        piso: 2,
        acepta_mascotas: false,
        amoblado: false,
        parqueadero: 'INCLUIDO',
        administracion: 'INCLUIDA',
        servicios_incluidos: true,
        respaldo_pedido: 'NINGUNO',
        disponible_desde: '2026-01-01',
      });
    });
    // Publicar sin la foto lo dice el servidor y se vuelve a lo que falta.
    await a.abrir(enUnidad(u, 'vista-previa'), { deCero: true });
    await a.tocar('publicar');
    expect(a.salto).toEqual({ como: 'dismissTo', a: enUnidad(u, 'publicar') });
    await a.seguir();
    expect(a.dice()).toContain('Te falta 1 dato');
    await a.tocar('falta-fotos');
    expect(a.salto?.a).toEqual(enUnidad(u, 'fotos'));
  });

  it('la matrícula se guarda en el perfil y la pide el sexto contrato de vivienda', async () => {
    const a = await arrendador();
    for (let n = 0; n < 5; n += 1) await contrato(a);
    const u = await listaParaPublicar(a);
    await a.pide(async () => {
      const { actualizarPerfil } = jest.requireActual<typeof import('../../src/api/perfil')>('../../src/api/perfil');
      await actualizarPerfil({ matricula_arrendador: null });
    });
    await a.abrir(enUnidad(u, 'publicar'), { deCero: true });
    expect(a.dice()).toContain('Te falta 1 dato');
    expect(a.dice()).toContain('Ley 820 de 2003, art. 28');
    await a.tocar('Todavía no la tengo');
    expect(a.salto?.como).toBe('back');
    await a.tocar('falta-matricula_arrendador');
    await a.seguir();
    await a.escribir('Número de la matrícula', 'MA-2027-1');
    await a.tocar('Guardar cambios');
    expect(a.salto?.como).toBe('back');
    expect((await a.pide(obtenerPerfil)).matricula_arrendador).toBe('MA-2027-1');
    const hay = await a.pide(() => obtenerAnuncioDeUnidad(u.inmuebleId, u.unidadId));
    expect(hay.faltan).toEqual([]);
  });
});

it('un texto con celular o dirección dice qué quitar, y no borra lo escrito', async () => {
  const a = await arrendador();
  const u = await listaParaPublicar(a);
  await a.abrir(enUnidad(u, 'vista-previa'), { deCero: true });
  await a.tocar('Cambiar algo');
  const conDatos = 'Muy iluminado. Llama al 310 555 0101, Calle 85 # 15-20';
  await a.escribir('Descripción (opcional)', conDatos);
  await a.tocar('Listo');
  await a.tocar('publicar');
  expect(a.dice()).toContain('Quita el celular y la dirección.');
  expect(a.valorDe('Descripción (opcional)')).toBe(conDatos);
  expect(await anunciosDe(a, u.unidadId)).toEqual([]);
  await a.escribir('Descripción (opcional)', 'Muy iluminado.');
  expect(a.dice()).not.toContain('Quita el celular');
  await a.tocar('Listo');
  await a.tocar('publicar');
  const [nuevo] = await anunciosDe(a, u.unidadId);
  expect(nuevo.descripcion).toBe('Muy iluminado.');

  // Lo mismo al cambiarlo después.
  await a.abrir(enAnuncio(nuevo.id, 'textos'), { deCero: true });
  await a.escribir('Título (opcional)', 'Escríbeme a ana@correo.com');
  await a.tocar('Guardar');
  expect(a.dice()).toContain('Quita el correo y la página web.');
  await a.escribir('Título (opcional)', 'Cerca del parque');
  await a.tocar('Guardar');
  expect(a.salto?.como).toBe('back');
  expect((await elAnuncio(a, nuevo.id)).titulo_escrito).toBe('Cerca del parque');
});

describe('con alguien viviendo ahí', () => {
  it('con la salida segura se publica desde El lugar, y la foto habitada se muestra después de verla', async () => {
    const a = await arrendador();
    const u = await listaParaPublicar(a, { fotos: [] });
    const c = await contrato(a, { unidad_id: u.unidadId });
    await a.pide(() => subirFotoFicha(u.inmuebleId, u.unidadId, archivo('sala.jpg'), 'Sala', clave()));
    await a.abrir(enUnidad(u, 'lugar'), { deCero: true });
    expect(a.porId('anuncio-del-lugar')).toBeUndefined();
    await a.abrir(enUnidad(u, 'publicar'), { deCero: true });
    expect(a.dice()).toContain('Todavía no se puede publicar');

    await a.pide(() => darAvisoNoRenovacion(c.id));
    await a.abrir(enUnidad(u, 'lugar'), { deCero: true });
    await a.tocar('Publicar anuncio');
    await a.seguir();
    expect(a.dice()).toContain('Una foto del lugar');
    await a.tocar('falta-foto_para_mostrar');
    await a.seguir();
    expect(a.dice()).toContain('Esta se tomó cuando alguien vivía ahí');
    const [foto] = (await a.pide(() => obtenerFicha(u.inmuebleId, u.unidadId))).fotos;
    await a.tocar(`foto-${foto.id}`);
    await a.seguir();
    await a.tocar('Mirarla y mostrarla');
    expect(a.dice()).toContain('¿Se puede mostrar?');
    await a.tocar('Sí, mostrarla');
    expect((await a.pide(() => obtenerFicha(u.inmuebleId, u.unidadId))).fotos[0].mostrar_habitada).toBe(true);
    await a.abrir(enUnidad(u, 'publicar'), { deCero: true });
    expect(a.salto).toEqual({ como: 'redirect', a: enUnidad(u, 'vista-previa') });
    await a.seguir();
    expect(a.dice()).toContain('Libre desde el');
    await a.tocar('publicar');
    const [nuevo] = await anunciosDe(a, u.unidadId);
    expect(nuevo.se_ve).toBe(true);
    await a.abrir(enUnidad(u, 'lugar'), { deCero: true });
    await a.tocar('Ver mi anuncio');
    expect(a.salto?.a).toEqual(enAnuncio(nuevo.id));
    // El precio del anuncio se puede cambiar aunque haya un contrato.
    await a.abrir(enUnidad(u, 'editar', { campo: 'canon' }), { deCero: true });
    expect(a.respuestaDe('Arriendo que pides')).toBe('$1.000.000');
  });
});

it('en las fotos se dice cuáles no salen, y con el lugar publicado ya no dice que solo tú las ves', async () => {
  const p = await publicado();
  const [primera] = (await p.a.pide(() => obtenerFicha(p.inmuebleId, p.unidadId))).fotos;
  await p.a.pide(() => actualizarFotoFicha(p.inmuebleId, p.unidadId, primera.id, { visible: false }));
  await p.a.abrir(enUnidad(p, 'fotos'), { deCero: true });
  expect(p.a.dice()).toContain('La escondiste');
  expect(p.a.dice()).toContain('En el anuncio salen las que dicen «Se ve»');
  expect(p.a.dice()).not.toContain('Solo tú ves estas fotos');
});

it('el barrio y la localidad se ponen en los datos del inmueble y salen en el anuncio', async () => {
  const a = await arrendador();
  const u = await listaParaPublicar(a);
  await a.abrir({ pathname: '/inmueble/[id]/editar', params: { id: u.inmuebleId } }, { deCero: true });
  expect(a.respuestaDe('Localidad')).toBe('Suba');
  await a.cambiar('Localidad');
  await a.tocar('Chapinero');
  await a.cambiar('Barrio');
  await a.escribir('Barrio', 'El Lago');
  await a.tocar('Guardar');
  expect(await a.pide(() => obtenerInmueble(u.inmuebleId))).toMatchObject({ barrio: 'El Lago', localidad: 'Chapinero' });
  await a.abrir(enUnidad(u, 'vista-previa'), { deCero: true });
  expect(a.dice()).toContain('El Lago, Chapinero, Bogotá');
});
