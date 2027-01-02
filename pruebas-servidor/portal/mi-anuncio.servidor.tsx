// EA3 P1 contra el servidor de verdad: un anuncio en cada situación, compartirlo, su letrero y quitarlo, con la respuesta
// perdida en cada envío.
import { Linking } from 'react-native';

import { compartidos } from '../archivos';
import { arrendador, guardarEscenario, inquilino, lugar } from '../personas';
import { marcar, paginaPublica } from '../personas/comun';
import { charla, listaParaPublicar, pregunta, publicado } from '../portal';
import { red } from '../red';
import { saltarADia, volverAlPresente } from '../tiempo';
import { anunciosDe, dejarEnRevision, elAnuncio, enAnuncio, enUnidad, loQuePidio } from './publicar';

jest.setTimeout(240_000);
afterEach(async () => {
  red.normal();
  await volverAlPresente();
});

const envios = (patron: RegExp) => red.peticiones.filter((p) => p.metodo !== 'GET' && patron.test(p.ruta));

it('con alguien que preguntó: Responderles, con su nombre, en cuatro peticiones', async () => {
  const c = await charla();
  await c.a.abrir(enAnuncio(c.anuncio.id), { deCero: true });
  expect(c.a.dice()).toContain('1 persona preguntó');
  expect(c.a.dice()).toContain('Camilo');
  expect(loQuePidio(c.a)).toEqual([
    'GET /anuncios',
    `GET /anuncios/${c.anuncio.id}/demanda`,
    `GET /conversaciones?anuncio_id=${c.anuncio.id}`,
  ]);
  await c.a.tocar('Responderles');
  expect(c.a.salto?.a).toEqual({ pathname: '/interesados', params: { anuncio: c.anuncio.id } });
  // Menos de tres que buscan algo así: no se dice ningún número.
  expect(c.a.dice()).not.toMatch(/buscan? algo así/);
});

it('pausar y volver a mostrarlo, con la respuesta perdida; y decir que sigue libre', async () => {
  const p = await publicado();
  const { id } = p.anuncio;
  await p.a.abrir(enAnuncio(id), { deCero: true });
  red.cortarDespues(/POST .*\/pausar$/);
  await p.a.tocar('Pausar');
  // Al volver a mirar ya está en pausa: se ve, sin repetir nada.
  expect(p.a.dice()).toContain('Está en pausa');
  expect(p.a.porId('puerta-compartir')).toBeUndefined();
  expect((await elAnuncio(p.a, id)).situacion).toBe('PAUSADO');
  await p.a.tocar('Volver a mostrarlo');
  expect((await elAnuncio(p.a, id)).situacion).toBe('VISIBLE');
  expect(p.a.porId('puerta-compartir')).toBeDefined();
  await p.a.tocar('puerta-sigue-libre');
  expect(p.a.dice()).toContain('Listo. Se ve hasta el');
});

it('a los 16 días pregunta si sigue libre, como lo primero', async () => {
  const p = await publicado();
  await saltarADia(16);
  await p.a.entrar();
  await p.a.abrir(enAnuncio(p.anuncio.id), { deCero: true });
  expect(p.a.dice()).toContain('¿Sigue libre?');
  expect(p.a.porId('puerta-compartir')).toBeUndefined();
  expect(p.a.porId('puerta-sigue-libre')).toBeUndefined();
  await p.a.tocar('Ya no');
  expect(p.a.salto?.a).toEqual(enAnuncio(p.anuncio.id, 'quitar'));
  await p.a.tocar('Sí, sigue libre');
  expect(p.a.dice()).toContain('Todavía nadie ha preguntado');
  expect((await elAnuncio(p.a, p.anuncio.id)).se_ve).toBe(true);
});

it('en revisión dice qué pasa y la versión se cuenta una sola vez, aunque se pierda la respuesta', async () => {
  const p = await publicado();
  await dejarEnRevision(p);
  await p.a.abrir(enAnuncio(p.anuncio.id), { deCero: true });
  expect(p.a.dice()).toContain('Lo estamos revisando');
  expect(p.a.hayBoton('Pausar')).toBe(false);
  await p.a.tocar('Contar mi versión');
  await p.a.tocar('enviar-version');
  expect(p.a.dice()).toContain('Escribe qué pasó.');
  await p.a.escribir('Tu versión', 'El lugar es mío y nunca pido plata.');
  red.cortarDespues(/POST .*\/explicacion$/);
  await p.a.tocar('enviar-version');
  expect((await elAnuncio(p.a, p.anuncio.id)).revision?.explicacion).toBe('El lugar es mío y nunca pido plata.');
  // La app ya sabe que llegó: la muestra y no la vuelve a pedir.
  expect(p.a.dice()).toContain('Esto nos contaste');
  expect(p.a.hayBoton('Contar mi versión')).toBe(false);
  // Quitarlo no sirve para publicar otro mientras se revisa.
  await p.a.abrir(enAnuncio(p.anuncio.id, 'quitar'), { deCero: true });
  await marcar(p.a, 'casilla-entiendo');
  await p.a.tocar('boton-decision');
  await p.a.abrir(enUnidad(p, 'vista-previa'), { deCero: true });
  await p.a.tocar('publicar');
  expect(p.a.dice()).toContain('Estamos revisando el anuncio anterior');
  expect(await anunciosDe(p.a, p.unidadId)).toHaveLength(1);
});

it('quitarlo pide la casilla, cierra las conversaciones y deja publicar otra vez', async () => {
  const c = await charla();
  const { id } = c.anuncio;
  await c.a.abrir(enAnuncio(id, 'quitar'), { deCero: true });
  expect(c.a.dice()).toContain('1 persona preguntó. Les avisamos');
  red.olvidar();
  const quitar = () => c.a.raiz?.root.findAll((n) => n.props.testID === 'boton-decision' && n.props.accessibilityState)[0];
  expect(quitar()?.props.accessibilityState.disabled).toBe(true);
  await marcar(c.a, 'casilla-entiendo');
  red.cortarDespues(/POST .*\/quitar$/);
  await c.a.tocar('boton-decision');
  expect(envios(/quitar$/)).toHaveLength(1);
  expect(c.a.dice()).toContain('Este anuncio ya se cerró');
  await c.a.abrir(enAnuncio(id), { deCero: true });
  expect(c.a.dice()).toContain('Lo quitaste');
  await c.a.tocar('Publicar otra vez');
  await c.a.seguir();
  expect(c.a.salto).toEqual({ como: 'redirect', a: enUnidad(c, 'vista-previa') });
  await c.a.seguir();
  await c.a.tocar('publicar');
  expect((await anunciosDe(c.a, c.unidadId)).map((a) => a.situacion)).toEqual(['VISIBLE', 'CERRADO']);
  // El viejo lleva al de ahora.
  await c.a.abrir(enAnuncio(id), { deCero: true });
  expect(c.a.hayBoton('Ver el de ahora')).toBe(true);
});

it('compartir: el mensaje se cambia, el enlace abre la página pública y no lleva nada privado', async () => {
  const p = await publicado();
  const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  await p.a.abrir(enAnuncio(p.anuncio.id, 'compartir'), { deCero: true });
  expect(loQuePidio(p.a)).toHaveLength(2);
  await p.a.tocar('Cambiar el mensaje');
  await p.a.escribir('Tu mensaje', 'Mira este lugar & dime');
  await p.a.tocar('Enviar por WhatsApp');
  const [url] = abrir.mock.calls.at(-1) as [string];
  const mandado = decodeURIComponent(url.replace('https://wa.me/?text=', ''));
  const enlace = mandado.split('\n').at(-1) as string;
  expect(mandado).toBe(`Mira este lugar & dime\n${enlace}`);
  expect(enlace).toMatch(new RegExp(`/a/${p.codigo}$`));
  const pagina = JSON.stringify(await paginaPublica(enlace));
  expect(pagina).toContain('Apartamento de 2 habitaciones');
  expect(pagina).not.toContain(p.direccion);
  await p.a.tocar('Copiar el enlace');
  expect(p.a.dice()).toContain('Enlace copiado.');
  abrir.mockRestore();
});

it('el letrero se baja con y sin precio', async () => {
  const p = await publicado();
  await p.a.abrir(enAnuncio(p.anuncio.id, 'letrero'), { deCero: true });
  expect(p.a.dice()).toContain('$1.330.000');
  compartidos.length = 0;
  await p.a.tocar('descargar-letrero');
  await marcar(p.a, 'con-precio-no');
  expect(p.a.dice()).not.toContain('$1.330.000');
  await p.a.tocar('descargar-letrero');
  expect(red.ultima(/letrero/)?.ruta).toContain('precio=no');
  expect(compartidos.map((c) => String.fromCharCode(...c.contenido.slice(0, 5)))).toEqual(['%PDF-', '%PDF-']);
});

it('Inmuebles lleva a todos los anuncios solo si hay alguno', async () => {
  const sin = await arrendador();
  await lugar(sin);
  await sin.abrir('/inmuebles', { deCero: true });
  expect(sin.porId('mis-anuncios')).toBeUndefined();
  const p = await publicado();
  await p.a.abrir('/inmuebles', { deCero: true });
  await p.a.tocar('Mis anuncios');
  await p.a.seguir();
  // La lista ya venía de Inmuebles.
  expect(loQuePidio(p.a)).toEqual([]);
  await p.a.tocar(`anuncio-${p.anuncio.id}`);
  expect(p.a.salto?.a).toEqual(enAnuncio(p.anuncio.id));
});

it('deja un escenario para mirarlo en el navegador', async () => {
  const c = await charla({ descripcion: 'Muy iluminado, a dos cuadras del parque.' });
  await pregunta(await inquilino('Marta Gil'), c.codigo);
  const u = await listaParaPublicar(c.a);
  const falta = await listaParaPublicar(c.a, { fotos: [], canon: 0 });
  const nadie = await publicado(c.a);
  const revisado = await publicado(c.a);
  await dejarEnRevision(revisado);
  const de = (d: { inmuebleId: string; unidadId: string }, p = '') =>
    `/inmueble/${d.inmuebleId}/unidad/${d.unidadId}${p && `/${p}`}`;
  const mio = (id: string, p = '') => `/mi-anuncio/${id}${p && `/${p}`}`;
  guardarEscenario('publicar', {
    arrendador: {
      de: c.a,
      rutas: [
        de(u),
        de(c),
        de(falta, 'publicar'),
        de(u, 'vista-previa'),
        mio(c.anuncio.id, 'publicado'),
        mio(c.anuncio.id),
        mio(nadie.anuncio.id),
        mio(revisado.anuncio.id),
        mio(c.anuncio.id, 'compartir'),
        mio(c.anuncio.id, 'letrero'),
        mio(c.anuncio.id, 'textos'),
        mio(c.anuncio.id, 'quitar'),
        '/mis-anuncios',
        '/inmuebles',
        de(c, 'fotos'),
        '/perfil?campo=matricula',
        `/inmueble/${c.inmuebleId}/editar`,
      ],
    },
  });
});
