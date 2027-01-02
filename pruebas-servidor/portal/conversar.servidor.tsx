// EA3 P3 contra el servidor de verdad: preguntar, quién preguntó, mensajes y el chat, con dos cuentas, la respuesta perdida en
// cada envío, el servidor lento y sin red.
import { act } from 'react-test-renderer';

import { quitarAnuncio } from '../../src/api/anuncios';
import {
  bloquearDesdeConversacion,
  cerrarConversacion,
  escribirMensaje,
  marcarLeida,
  obtenerConversacion,
  type RolDeConversacion,
} from '../../src/api/conversaciones';
import { actualizarPerfilInquilino } from '../../src/api/inquilino';
import { escribirEnCharla, olvidarCharlas } from '../../src/conversacion/memoria';
import { leerPendiente, olvidarPendiente, ponerPendiente } from '../../src/portal/pendiente';
import { clave, guardarEscenario, inquilino, type Persona } from '../personas';
import { marcar, propias, sql } from '../personas/comun';
import { charla, conVisita, pregunta, publicado } from '../portal';
import { red } from '../red';
import { pasar } from '../telefono';
import { nadie } from './lugares';

jest.setTimeout(240_000);
beforeEach(() => {
  olvidarPendiente();
  olvidarCharlas();
});
afterEach(() => red.normal());

const enPreguntar = (codigo: string) => `/anuncio/${codigo}/preguntar`;
const enCharla = (rol: RolDeConversacion, id: string) => `/${rol === 'arrendador' ? 'interesado' : 'charla'}/${id}`;
const delServidor = (p: Persona, rol: RolDeConversacion, id: string) => p.pide(() => obtenerConversacion(rol, id));
const cuantas = (texto: string, dice: string) => dice.split(texto).length - 1;
const envios = (patron: RegExp) => red.peticiones.filter((p) => p.metodo === 'POST' && patron.test(p.ruta));
/** Quien pregunta una segunda vez por el mismo lugar. */
const mensajesDe = (id: string) => Number(sql(`select count(*) from "MensajeConversacion" where conversacion_id = '${id}'`).trim());

describe('preguntar', () => {
  it('se llena sin cuenta, la pide al enviar y sale una sola vez aunque se pierda la respuesta', async () => {
    const p = await publicado(undefined, { barrio: 'Niza' });
    const t = nadie();
    await t.abrir(enPreguntar(p.codigo), { deCero: true });
    expect(t.dice()).toContain('Preséntate a Marta');
    expect(t.dice()).toContain('Tu celular no sale');
    expect(t.valorDe('Tu mensaje')).toContain('Hola, Marta.');
    await t.tocar('Enviar');
    expect(t.dice()).toContain('Di cuántos van a vivir ahí.');
    await t.tocar('personas-4');
    await t.tocar('Más personas en ¿Cuántos son?');
    await t.tocar('mascota-OTRA');
    await t.tocar('codeudor-SI');
    await t.escribir('Tu mensaje', 'Hola, ¿puedo ir el sábado?');
    await t.tocar('Enviar');
    expect(t.salto?.a).toBe('/registro-inquilino');
    const pendiente = leerPendiente();
    expect(pendiente).toMatchObject({ para: 'preguntar', ruta: enPreguntar(p.codigo), quien: 'Marta' });

    const i = await inquilino();
    ponerPendiente(pendiente!);
    red.olvidar();
    red.cortarDespues(/POST .*\/preguntar$/);
    await i.abrir(enPreguntar(p.codigo), { deCero: true });
    expect(i.dice()).toContain('No sabemos si quedó guardado');
    expect(i.valorDe('Tu mensaje')).toBe('Hola, ¿puedo ir el sábado?');
    await i.tocar('Enviar');
    const [uno, dos] = envios(/preguntar$/);
    expect(uno.cuerpo).toMatchObject({ personas: 5, mascota: 'OTRA', codeudor: 'SI', mensaje: 'Hola, ¿puedo ir el sábado?' });
    expect(dos.cuerpo).toEqual(uno.cuerpo);
    expect(i.salto).toMatchObject({ como: 'replace', a: { pathname: '/charla/[id]' } });
    await i.seguir();
    expect(i.dice()).toContain('Hola, ¿puedo ir el sábado?');
    expect(i.dice()).toContain('Te avisamos cuando responda.');
  });

  it('ya preguntó: abre esa conversación, desde el formulario y desde la dirección', async () => {
    const c = await charla();
    await c.i.abrir(enPreguntar(c.codigo), { deCero: true });
    expect(c.i.salto).toEqual({ como: 'redirect', a: { pathname: '/charla/[id]', params: { id: c.id } } });
    // Lo escribió sin cuenta y entró con una que ya había preguntado: lo escrito queda en la caja.
    ponerPendiente({
      para: 'preguntar',
      ruta: enPreguntar(c.codigo),
      datos: { clave: clave(), respuestas: { personas: 1, mascota: 'NO', codeudor: 'NO', mudanza: '2099-01-01', mensaje: 'x' } },
    });
    const { respuestas } = leerPendiente()!.datos as { respuestas: Record<string, unknown> };
    respuestas.mudanza = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    respuestas.mensaje = '¿Se puede ir mañana?';
    await c.i.abrir(enPreguntar(c.codigo), { deCero: true });
    expect(c.i.salto).toMatchObject({ como: 'replace', a: { params: { id: c.id } } });
    await c.i.seguir();
    expect(c.i.valorDe('Escribe un mensaje')).toBe('¿Se puede ir mañana?');
    expect(mensajesDe(c.id)).toBe(1);
  });

  it('un lugar que no es para vivir dice qué más le llega; quien arrienda no puede preguntar; el bloqueo propio lleva a quitarlo', async () => {
    const c = await charla();
    sql(`update "Unidad" set tipo = 'LOCAL' where id = '${c.unidadId}'`);
    const t = nadie();
    await t.abrir(enPreguntar(c.codigo), { deCero: true });
    expect(t.dice()).not.toContain('¿Tienes mascota?');
    expect(t.dice()).toContain('También le llega: 1 persona, sin mascota');
    await c.a.abrir(enPreguntar(c.codigo), { deCero: true });
    expect(c.a.dice()).toContain('Es para quien busca arriendo');

    const otro = await publicado(c.a);
    await c.i.pide(() => bloquearDesdeConversacion('inquilino', c.id));
    await c.i.abrir(enPreguntar(otro.codigo), { deCero: true });
    await c.i.tocar('personas-2');
    await c.i.tocar('mascota-NO');
    await c.i.tocar('codeudor-NO');
    await c.i.tocar('Enviar');
    expect(c.i.dice()).toContain('Bloqueaste a esta persona');
    await c.i.tocar('Ver a quién bloqueaste');
    expect(c.i.salto?.a).toBe('/mis-bloqueados');
  });
});

describe('las listas', () => {
  it('quién preguntó: por orden de llegada, en grupos, y abre su chat', async () => {
    const c = await charla();
    const luisa = await inquilino('Luisa Duarte');
    const { id } = await pregunta(luisa, c.codigo, { personas: 1, mascota: 'NO', codeudor: 'SI' });
    const jairo = await inquilino('Jairo Peña');
    await pregunta(jairo, c.codigo);
    await conVisita({ ...c, i: luisa, id });
    await c.a.pide(() => marcarLeida('arrendador', id));
    await c.a.abrir(`/interesados?anuncio=${c.anuncio.id}`, { deCero: true });
    expect(propias(c.a).filter((l) => l.includes('conversaciones'))).toEqual([`GET /conversaciones?anuncio_id=${c.anuncio.id}`]);
    expect(c.a.dice()).toContain('3 personas preguntaron');
    const dice = c.a.dice();
    expect(dice.indexOf('Camilo')).toBeLessThan(dice.indexOf('Jairo'));
    expect(dice).toContain('2 personas, con un gato. Está buscando codeudor');
    expect(dice).toContain('Van por orden de llegada. RentCheck no les pone puntaje.');
    await c.a.tocar(`interesado-${c.id}`);
    expect(c.a.salto?.a).toEqual({ pathname: '/interesado/[id]', params: { id: c.id } });
    // De todos los anuncios dice por cuál.
    await c.a.abrir('/interesados', { deCero: true });
    expect(c.a.dice()).toMatch(/\. 2 personas, con un gato/);
  });

  it('mensajes: cómo va cada una, y la que se arrendó o se quitó lo dice', async () => {
    const i = await inquilino('Marta Ruiz');
    const uno = await publicado();
    const dos = await publicado();
    await i.abrir('/mensajes', { deCero: true });
    expect(i.dice()).toContain('Todavía no has preguntado por ningún lugar');
    const a = await pregunta(i, uno.codigo);
    const b = await pregunta(i, dos.codigo);
    await uno.a.pide(() => escribirMensaje('arrendador', a.id, 'Sí, está libre. ¿Cuándo quieres verlo?', clave()));
    await dos.a.pide(() => quitarAnuncio(dos.anuncio.id));
    await i.abrir('/mensajes', { deCero: true });
    expect(propias(i).filter((l) => l.includes('conversaciones'))).toEqual(['GET /inquilino/conversaciones']);
    expect(i.dice()).toContain('Sí, está libre. ¿Cuándo quieres verlo?');
    expect(i.dice()).toContain('El anuncio ya no está publicado. Conversación cerrada');
    await i.tocar(`charla-${b.id}`);
    expect(i.salto?.a).toEqual({ pathname: '/charla/[id]', params: { id: b.id } });
  });
});

describe('el chat', () => {
  it('abre en cuatro peticiones o menos, marca leído hasta el último y dice de quién es cada mensaje', async () => {
    const c = await charla();
    await c.a.abrir(enCharla('arrendador', c.id), { deCero: true });
    const deLaCharla = (p: Persona) => propias(p).filter((l) => l.includes('/conversaciones'));
    expect(deLaCharla(c.a)).toEqual([`GET /conversaciones/${c.id}`, `POST /conversaciones/${c.id}/leida`]);
    expect(c.a.peticiones.map((p) => `${p.metodo} ${p.ruta}`)).toHaveLength(4);
    expect(envios(/leida$/).at(-1)?.cuerpo).toHaveProperty('hasta');
    expect(c.a.dice()).toContain('Se presentó así');
    expect(c.a.dice()).toContain('2 personas, con un gato.');
    expect(c.a.hayBoton('Proponer una visita')).toBe(true);
    expect((await delServidor(c.a, 'arrendador', c.id)).sin_leer).toBe(0);
    await c.i.abrir(enCharla('inquilino', c.id), { deCero: true });
    // Nada sin leer: no se marca.
    expect(deLaCharla(c.i)).toEqual([`GET /inquilino/conversaciones/${c.id}`]);
    expect(c.i.peticiones.length).toBeLessThanOrEqual(4);
    expect(c.i.dice()).not.toContain('Se presentó así');
  });

  it('un mensaje con la respuesta perdida y el refresco que ya lo trajo: uno solo, aquí y en el servidor', async () => {
    const c = await charla();
    await c.i.abrir(enCharla('inquilino', c.id), { deCero: true });
    red.cortarDespues(/POST .*\/mensajes$/);
    await c.i.escribir('Escribe un mensaje', '¿Tiene parqueadero?');
    await c.i.tocar('enviar-mensaje');
    await c.i.calma();
    expect(c.i.valorDe('Escribe un mensaje')).toBe('');
    // El refresco de después ya lo encontró: no queda ni «Reintentar» ni otro igual.
    expect(cuantas('¿Tiene parqueadero?', c.i.dice())).toBe(1);
    expect(c.i.dice()).not.toContain('Reintentar');
    expect(mensajesDe(c.id)).toBe(2);
  });

  it('sin red queda con «Reintentar», no se pierde al salir y sale con la misma clave, en orden', async () => {
    const c = await charla();
    await c.i.abrir(enCharla('inquilino', c.id), { deCero: true });
    red.olvidar();
    red.cortarAntes(/POST .*\/mensajes$/);
    await c.i.escribir('Escribe un mensaje', 'Primero');
    await c.i.tocar('enviar-mensaje');
    expect(c.i.dice()).toContain('Primero | No sabemos si salió | Reintentar');
    await c.i.escribir('Escribe un mensaje', 'A medias');
    // Sale del chat y vuelve.
    await c.i.abrir('/mensajes');
    await c.i.abrir(enCharla('inquilino', c.id));
    expect(c.i.valorDe('Escribe un mensaje')).toBe('A medias');
    expect(c.i.dice()).toContain('Reintentar');
    // El nuevo no se adelanta: primero sale el que faltaba.
    await c.i.escribir('Escribe un mensaje', 'Segundo');
    await c.i.tocar('enviar-mensaje');
    await c.i.calma();
    const claves = envios(/mensajes$/).map((p) => p.encabezados['Idempotency-Key']);
    expect(claves[1]).toBe(claves[0]);
    expect(claves[2]).not.toBe(claves[0]);
    const { mensajes } = await delServidor(c.i, 'inquilino', c.id);
    expect(mensajes.map((m) => m.texto)).toEqual(['Hola, ¿todavía está libre?', 'Primero', 'Segundo']);
    expect(c.i.dice()).not.toContain('Reintentar');
  });

  it('con el servidor lento, tres seguidos llegan en orden y una sola vez', async () => {
    const c = await charla();
    await c.i.abrir(enCharla('inquilino', c.id), { deCero: true });
    red.lenta(500);
    for (const texto of ['Uno', 'Dos', 'Dos']) {
      await act(async () => escribirEnCharla('inquilino', c.id, texto));
      // Sin esperar a que salga el anterior.
      await act(async () => void c.i.porId('enviar-mensaje')?.props.onPress());
    }
    await pasar(200);
    expect(c.i.dice()).toContain('Enviando…');
    await pasar(3_500);
    await c.i.calma();
    red.normal();
    const { mensajes } = await delServidor(c.i, 'inquilino', c.id);
    expect(mensajes.map((m) => m.texto)).toEqual(['Hola, ¿todavía está libre?', 'Uno', 'Dos', 'Dos']);
    expect(cuantas('Dos', c.i.dice())).toBe(2);
  });

  it('lo nuevo llega solo, sin volver a pedir la conversación, y uno que se cruzó con el propio no se pierde', async () => {
    const c = await charla();
    await c.i.abrir(enCharla('inquilino', c.id), { deCero: true });
    // Quien arrienda escribe justo antes de que salga el propio.
    await c.a.pide(() => escribirMensaje('arrendador', c.id, 'Sí, está libre', clave()));
    c.i.usar();
    red.olvidar();
    await c.i.abrir(enCharla('inquilino', c.id));
    await c.i.escribir('Escribe un mensaje', '¿Y el depósito?');
    await c.i.tocar('enviar-mensaje');
    await c.i.calma();
    expect(c.i.dice()).toMatch(/Sí, está libre.*¿Y el depósito\?/);
    await pasar(10_500);
    await c.i.calma();
    const lecturas = red.lineas().filter((l) => l.startsWith(`GET /inquilino/conversaciones/${c.id}`));
    expect(lecturas.length).toBeGreaterThanOrEqual(2);
    expect(lecturas.every((l) => l.includes('?despues_de='))).toBe(true);
  });

  it('una larga: abre con los últimos 30 y trae los de atrás', async () => {
    const c = await charla();
    sql(`insert into "MensajeConversacion" (id, conversacion_id, autor, texto, creado_en)
         select gen_random_uuid(), '${c.id}', 'ARRENDADOR', 'Mensaje número ' || n, now() + n * interval '1 millisecond' from generate_series(1, 45) n`);
    await c.i.abrir(enCharla('inquilino', c.id), { deCero: true });
    expect(c.i.dice()).toContain('Mensaje número 45');
    expect(c.i.dice()).not.toContain('Mensaje número 5 ');
    await c.i.tocar('ver-anteriores');
    expect(cuantas('Mensaje número ', c.i.dice())).toBe(45);
    expect(c.i.dice()).toContain('Hola, ¿todavía está libre?');
    expect(c.i.porId('ver-anteriores')).toBeUndefined();
  });

  it('el aviso de la plata sale cuando alguien pide un anticipo', async () => {
    const c = await charla();
    await c.a.pide(() => escribirMensaje('arrendador', c.id, 'Consígname un anticipo para separarlo.', clave()));
    await c.i.abrir(enCharla('inquilino', c.id), { deCero: true });
    expect(c.i.dice()).toContain('No pagues antes de ver el lugar y firmar');
  });

  it('bloqueada por la otra persona: queda solo para leer y no dice por qué', async () => {
    const c = await charla();
    await c.i.abrir(enCharla('inquilino', c.id), { deCero: true });
    await c.a.pide(() => bloquearDesdeConversacion('arrendador', c.id));
    await c.i.abrir(enCharla('inquilino', c.id));
    await c.i.escribir('Escribe un mensaje', '¿Sigues ahí?');
    await c.i.tocar('enviar-mensaje');
    expect(c.i.dice()).toContain('Ya no se puede escribir en esta conversación');
    expect(c.i.dice()).toContain('No se pudo enviar');
    expect(c.i.dice()).not.toMatch(/bloque/i);
    expect(c.i.hayCampo('Escribe un mensaje')).toBe(false);
    // Quien bloqueó lo ve, y sabe qué hacer.
    await c.a.abrir(enCharla('arrendador', c.id), { deCero: true });
    expect(c.a.dice()).toContain('Bloqueaste a Camilo');
  });

  it('cerrarla pide confirmar, aguanta la respuesta perdida, y a la otra persona le dice sin culpar', async () => {
    const c = await charla();
    await c.i.abrir(enCharla('inquilino', c.id), { deCero: true });
    await c.i.tocar('menu-charla');
    await c.i.tocar('cerrar-charla');
    expect(c.i.dice()).toContain('¿Cerrar la conversación?');
    await marcar(c.i, 'casilla-entiendo');
    red.cortarDespues(/POST .*\/cerrar$/);
    await c.i.tocar('boton-decision');
    await c.i.calma();
    expect(c.i.dice()).toContain('Cerraste esta conversación');
    await c.a.abrir(enCharla('arrendador', c.id), { deCero: true });
    expect(c.a.dice()).toContain('La cerró quien preguntó');
    expect(c.a.hayCampo('Escribe un mensaje')).toBe(false);
    expect(c.a.hayBoton('Proponer una visita')).toBe(false);
  });

  it('compartir el WhatsApp: dice cuál, aguanta la respuesta perdida y la otra persona ya puede escribir por ahí', async () => {
    const c = await charla();
    await c.i.abrir(enCharla('inquilino', c.id), { deCero: true });
    await c.i.tocar('compartir-whatsapp');
    expect(c.i.dice()).toContain('3109876543');
    await marcar(c.i, 'casilla-entiendo');
    red.cortarDespues(/POST .*\/whatsapp$/);
    await c.i.tocar('boton-decision');
    await c.i.calma();
    expect(c.i.dice()).toContain('Ya compartiste tu WhatsApp con Marta.');
    await c.a.abrir(enCharla('arrendador', c.id), { deCero: true });
    expect(c.a.hayBoton('Escribir')).toBe(true);
    // Sin celular en la cuenta lleva a ponerlo.
    sql(`update "Inquilino" set telefono = null where correo = '${c.i.correo}'`);
    const otro = await publicado();
    const { id } = await pregunta(c.i, otro.codigo);
    await c.i.abrir(enCharla('inquilino', id), { deCero: true });
    await c.i.tocar('compartir-whatsapp');
    await c.i.tocar('Agregar mi celular');
    expect(c.i.salto?.a).toBe('/mi-perfil');
    await c.i.pide(() => actualizarPerfilInquilino({ telefono: '3109876543' }));
  });

  it('la conversación de otra persona no abre', async () => {
    const c = await charla();
    const otra = await inquilino('Otra Persona');
    await otra.abrir(enCharla('inquilino', c.id), { deCero: true });
    expect(otra.dice()).toContain('Esta conversación ya no está');
    await c.a.pide(() => cerrarConversacion('arrendador', c.id));
  });
});

it('deja el escenario para el visor', async () => {
  const c = await charla({ titulo: 'Apartaestudio de la terraza' });
  const luisa = await inquilino('Luisa Duarte');
  const con = await pregunta(luisa, c.codigo, { personas: 1, mascota: 'NO', codeudor: 'SI' });
  await conVisita({ ...c, i: luisa, id: con.id });
  const jairo = await inquilino('Jairo Peña');
  const cerrada = await pregunta(jairo, c.codigo, { mascota: 'PERRO' });
  await jairo.pide(() => cerrarConversacion('inquilino', cerrada.id));
  await luisa.pide(() => escribirMensaje('inquilino', con.id, 'Prefiero por la mañana.', clave()));
  await c.a.pide(() => escribirMensaje('arrendador', con.id, 'Listo. ¿Me consignas algo para separarlo?', clave()));
  const sola = await inquilino('Marta Ruiz');
  const otro = await publicado(c.a, { titulo: 'Apartamento remodelado' });
  await pregunta(sola, otro.codigo);
  expect(
    guardarEscenario('conversar', {
      arrendador: {
        de: c.a,
        rutas: ['/interesados', `/interesados?anuncio=${c.anuncio.id}`, `/interesado/${c.id}`, `/interesado/${con.id}`, `/interesado/${c.id}/proponer`, `/interesado/${con.id}/visita`, `/interesado/${cerrada.id}`],
      },
      inquilino: { de: luisa, rutas: ['/mensajes', `/charla/${con.id}`, `/charla/${con.id}/visita`, enPreguntar(otro.codigo)] },
      busca: { de: c.i, rutas: ['/mensajes', `/charla/${c.id}`] },
      anonimo: { rutas: [enPreguntar(c.codigo)] },
    }),
  ).toBeTruthy();
});
