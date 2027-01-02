// EA3 P6 contra el servidor de verdad: reportar un anuncio y bloquear, desde el anuncio, desde el chat y desde la lista, con la
// respuesta perdida en cada envío y con el servidor lento.
import { QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { quitarAnuncio } from '../../src/api/anuncios';
import { escribirMensaje, listarBloqueos, obtenerConversacion, type RolDeConversacion } from '../../src/api/conversaciones';
import { CuidadoEnLaCharla } from '../../src/componentes/v6/portal/CuidadoEnLaCharla';
import { leerPendiente, olvidarPendiente } from '../../src/portal/pendiente';
import { textosDe } from '../../src/pruebas/pantallas';
import { clave, guardarEscenario, inquilino, type Persona } from '../personas';
import { sql, tocarYa } from '../personas/comun';
import { charla, pregunta, publicado } from '../portal';
import { red } from '../red';
import { nadie } from './lugares';

jest.setTimeout(240_000);
beforeEach(() => olvidarPendiente());
afterEach(() => red.normal());

const reportes = (codigo: string) =>
  sql(
    `select r.motivo, coalesce(r.texto, '') from "ReporteAnuncio" r join "Anuncio" a on a.id = r.anuncio_id where a.codigo = '${codigo}' order by r.creado_en`,
  )
    .trim()
    .split('\n')
    .filter(Boolean);
const aReportar = (codigo: string) => `/anuncio/${codigo}/reportar`;
const CUENTANOS = 'Cuéntanos más (opcional)';

it('sin cuenta se llena y, ya con ella, se envía lo escrito; repetirlo cambia el motivo del que ya hizo', async () => {
  const p = await publicado();
  const t = nadie();
  await t.abrir(aReportar(p.codigo), { deCero: true });
  await t.tocar('motivo-PIDE_PLATA_ANTES');
  await t.escribir(CUENTANOS, 'Me pidió el depósito por adelantado');
  await t.tocar('enviar-reporte');
  expect(t.salto?.a).toBe('/registro-inquilino');
  expect(reportes(p.codigo)).toEqual([]);
  expect(leerPendiente()?.datos).toEqual({ motivo: 'PIDE_PLATA_ANTES', texto: 'Me pidió el depósito por adelantado' });

  const i = await inquilino();
  red.lenta(400);
  await i.abrir(aReportar(p.codigo), { deCero: true });
  red.normal();
  expect(i.dice()).toContain('Recibimos tu reporte');
  expect(reportes(p.codigo)).toEqual(['PIDE_PLATA_ANTES|Me pidió el depósito por adelantado']);

  await i.abrir(aReportar(p.codigo), { deCero: true });
  await i.tocar('motivo-NO_EXISTE');
  red.cortarDespues(/POST .*\/reportar$/);
  await i.tocar('enviar-reporte');
  // Quedó, pero no se supo: lo escogido sigue ahí y repetirlo no hace otro. Sin texto, el servidor deja el de antes.
  expect(i.hayBoton('Enviar el reporte')).toBe(true);
  await i.tocar('enviar-reporte');
  expect(i.dice()).toContain('Recibimos tu reporte');
  expect(reportes(p.codigo)).toEqual(['NO_EXISTE|Me pidió el depósito por adelantado']);
});

it('uno que ya se revisó lo dice; y uno que ya quitaron también se puede reportar', async () => {
  const p = await publicado();
  const i = await inquilino();
  await i.abrir(aReportar(p.codigo), { deCero: true });
  await i.tocar('motivo-OTRO');
  await i.tocar('enviar-reporte');
  sql(
    `update "ReporteAnuncio" set estado = 'DESCARTADO', revisado_en = now() where anuncio_id = '${p.anuncio.id}'`,
  );
  await i.abrir(aReportar(p.codigo), { deCero: true });
  await i.tocar('motivo-ME_TRATO_MAL');
  await i.tocar('enviar-reporte');
  expect(i.dice()).toContain('Ya revisamos tu reporte');

  const otro = await inquilino();
  await p.a.pide(() => quitarAnuncio(p.anuncio.id));
  await otro.abrir(aReportar(p.codigo), { deCero: true });
  await otro.tocar('motivo-PIDE_PLATA_ANTES');
  await otro.tocar('enviar-reporte');
  expect(otro.dice()).toContain('Recibimos tu reporte');
});

it('«Solo bloquear» desde el anuncio, sin haber conversado; con doble toque y la respuesta perdida queda uno, y se deshace ahí', async () => {
  const p = await publicado();
  const i = await inquilino();
  await i.abrir(aReportar(p.codigo), { deCero: true });
  await i.tocar('solo-bloquear');
  red.cortarDespues(/POST .*\/bloqueo$/);
  await tocarYa(i, 'bloquear', 2);
  await i.calma();
  await i.tocar('bloquear');
  expect(i.dice()).toContain('Bloqueaste a');
  expect(await i.pide(() => listarBloqueos('inquilino'))).toMatchObject([{ nombre: 'Marta', conversacion_id: null }]);
  red.cortarDespues(/DELETE .*\/bloqueo$/);
  await i.tocar('quitar-bloqueo');
  await i.tocar('quitar-bloqueo');
  expect(i.hayBoton('Enviar el reporte')).toBe(true);
  expect(await i.pide(() => listarBloqueos('inquilino'))).toEqual([]);
});

/** El menú del chat, solo: con la conversación como la tiene el servidor. */
async function elMenu(quien: Persona, rol: RolDeConversacion, id: string, codigo: string) {
  quien.cerrar();
  const { la_bloqueaste } = await quien.pide(() => obtenerConversacion(rol, id));
  const cerrar = jest.fn();
  await act(async () => {
    quien.raiz = create(
      <QueryClientProvider client={quien.cliente}>
        <CuidadoEnLaCharla rol={rol} conversacionId={id} codigo={codigo} nombre="Alguien" bloqueada={la_bloqueaste} cerrar={cerrar} />
      </QueryClientProvider>,
    ) as ReactTestRenderer;
  });
  return { cerrar, dice: () => textosDe(quien.raiz as ReactTestRenderer).join(' | ') };
}

it.each(['arrendador', 'inquilino'] as const)('desde el chat, %s: bloquea y quita, y nadie escribe mientras tanto', async (rol) => {
  const c = await charla();
  const [yo, otra] = rol === 'arrendador' ? [c.a, c.i] : [c.i, c.a];
  const suRol = rol === 'arrendador' ? 'inquilino' : 'arrendador';
  const menu = await elMenu(yo, rol, c.id, c.codigo);
  await yo.tocar('pedir-bloqueo');
  await yo.tocar('bloquear');
  expect(menu.cerrar).toHaveBeenCalled();
  await expect(otra.pide(() => escribirMensaje(suRol, c.id, 'Hola', clave()))).rejects.toMatchObject({ codigo: 'NO_PUEDES_ESCRIBIR' });
  // A la otra persona no se le deja notar.
  expect((await otra.pide(() => obtenerConversacion(suRol, c.id))).la_bloqueaste).toBe(false);

  const otraVez = await elMenu(yo, rol, c.id, c.codigo);
  expect(otraVez.dice()).toContain('Quitar el bloqueo');
  red.cortarDespues(/DELETE .*\/bloqueo$/);
  await yo.tocar('quitar-bloqueo');
  await yo.tocar('quitar-bloqueo');
  expect(otraVez.cerrar).toHaveBeenCalled();
  await otra.pide(() => escribirMensaje(suRol, c.id, 'Hola otra vez', clave()));
});

it.each(['arrendador', 'inquilino'] as const)('la lista de %s: dice a quién, abre la conversación y quita el bloqueo', async (rol) => {
  const c = await charla();
  const yo = rol === 'arrendador' ? c.a : c.i;
  await elMenu(yo, rol, c.id, c.codigo);
  await yo.tocar('pedir-bloqueo');
  await yo.tocar('bloquear');
  await yo.abrir(rol === 'arrendador' ? '/quien-ve' : '/mis-datos', { deCero: true });
  await yo.tocar('bloqueados');
  await yo.seguir();
  const [b] = await yo.pide(() => listarBloqueos(rol));
  expect(yo.dice()).toContain(b.nombre);
  await yo.tocar(`bloqueo-${b.id}`);
  expect(yo.salto?.a).toEqual({ pathname: rol === 'arrendador' ? '/interesado/[id]' : '/charla/[id]', params: { id: c.id } });
  await yo.tocar(`quitar-${b.id}`);
  red.cortarDespues(/DELETE .*bloqueos\//);
  await yo.tocar('confirmar-quitar');
  // Ya no está en el servidor: repetirlo no es un error.
  if (yo.porId('confirmar-quitar')) await yo.tocar('confirmar-quitar');
  expect(yo.dice()).toContain('No has bloqueado a nadie');
});

it('deja el escenario para el visor', async () => {
  const c = await charla({ titulo: 'Apartaestudio de la terraza' });
  await elMenu(c.i, 'inquilino', c.id, c.codigo);
  await c.i.tocar('pedir-bloqueo');
  await c.i.tocar('bloquear');
  for (const nombre of ['Hermenegildo Tibaduiza', 'Luz Marina Ríos']) {
    const quien = await inquilino(nombre);
    const { id } = await pregunta(quien, c.codigo);
    await elMenu(c.a, 'arrendador', id, c.codigo);
    await c.a.tocar('pedir-bloqueo');
    await c.a.tocar('bloquear');
  }
  guardarEscenario('cuidado', {
    anonimo: { rutas: [aReportar(c.codigo)] },
    busca: { de: c.i, rutas: [aReportar(c.codigo), '/mis-bloqueados', '/mis-datos'] },
    arrienda: { de: c.a, rutas: [aReportar(c.codigo), '/bloqueados', '/quien-ve', '/tus-datos', '/avisos-celular'] },
    vacia: { de: await inquilino('Nueva Persona'), rutas: ['/mis-bloqueados'] },
  });
});
