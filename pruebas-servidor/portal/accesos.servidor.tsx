// EA3 P6 contra el servidor de verdad: cada aviso del portal, el que de verdad genera el servidor, tocado en la lista de avisos
// y hasta su pantalla; lo que espera en el Inicio de los dos roles; y cerrar la cuenta con anuncios y conversaciones.
import { act } from 'react-test-renderer';

import { api } from '../../src/api/cliente';
import {
  cancelarVisita,
  cerrarConversacion,
  compartirWhatsapp,
  escribirMensaje,
  escogerHorario,
  listarConversaciones,
  ningunoSirve,
  proponerVisita,
} from '../../src/api/conversaciones';
import { darAvisoInquilino, obtenerPerfilInquilino } from '../../src/api/inquilino';
import { abrirInvitacion, tomarInvitacion } from '../../src/api/invitaciones';
import { proponerCobro, responderCobro } from '../../src/api/mantenimiento';
import { anularInvitacion, crearMiArriendo, invitar } from '../../src/api/miArriendo';
import { guardarAnuncio, guardarBusqueda } from '../../src/api/portal';
import { presentacionDeAlerta } from '../../src/alertas/presentacion';
import { direccionLocal } from '../direccion';
import type { Href } from '../navegador';
import { arrendador, clave, CONTRASENA, contrato, guardarEscenario, inquilino, mesHace, pareja, type Persona } from '../personas';
import { carril, hasta, propias, sql, tareasDiarias, tocarYa } from '../personas/comun';
import { arreglo, cobroDe } from '../plata/ayudas';
import { type Charla, charla, conVisita, enHoras, pregunta, publicado } from '../portal';
import { red } from '../red';
import { saltarADia, volverAlPresente } from '../tiempo';
import { barrioNuevo } from './lugares';
import { dejarEnRevision, enAnuncio } from './publicar';

declare const process: { env: Record<string, string | undefined> };
jest.setTimeout(240_000);
afterEach(async () => {
  red.normal();
  await volverAlPresente();
});

const LISTA = { arrendador: '/alertas-arrendador', inquilino: '/alertas' } as const;
/** Toca en la lista el aviso más nuevo de ese tipo y abre a dónde lleva. null: no lleva a ninguna parte. */
async function tocarAviso(quien: Persona, tipo: string, destino: Href | null) {
  await quien.abrir(LISTA[quien.tipo], { deCero: true });
  const { titulo } = presentacionDeAlerta(tipo);
  const fila = quien.raiz?.root.findAll(
    (n) =>
      n.props.accessibilityRole === 'button' &&
      typeof n.props.onPress === 'function' &&
      n.findAll((h) => h.props.children === titulo).length > 0,
  )[0];
  if (!fila) throw new Error(`No hay un aviso «${titulo}» en: ${quien.dice()}`);
  await act(async () => void fila.props.onPress());
  await quien.calma();
  if (destino === null) return void expect(quien.salto).toBeUndefined();
  expect(quien.salto?.a).toEqual(destino);
  await quien.seguir();
}
const aCharla = (c: Charla, quien: Persona, pantalla = '') => ({
  pathname: `/${quien.tipo === 'arrendador' ? 'interesado' : 'charla'}/[id]${pantalla}`,
  params: { id: c.id },
});
/** Una visita confirmada para dentro de un rato: la hora se pone en la base, porque proponerla exige más de una hora. */
async function visitaDeHoy(c: Charla) {
  const { visitaId } = await conVisita(c);
  sql(`update "Visita" set escogido = now() + interval '5 minutes', horarios = array[now() + interval '5 minutes'] where id = '${visitaId}'`);
  return visitaId;
}
/** Con la cédula de su cuenta, si ya tiene: con otra, el servidor no le ofrece aceptarlo. */
async function arrendarA(c: Charla) {
  const { cedula } = await c.i.pide(obtenerPerfilInquilino);
  return contrato(c.a, {
    unidad_id: c.unidadId,
    conversacion_id: c.id,
    ...(cedula ? { inquilino_nuevo: { nombre: 'Camilo Peña', cedula, telefono: '3109876543' } } : {}),
  });
}

describe('cada aviso abre su lugar', () => {
  it('los de una conversación, en los dos roles', async () => {
    const c = await charla();
    await tocarAviso(c.a, 'CONVERSACION_NUEVA', aCharla(c, c.a));
    await c.a.pide(() => escribirMensaje('arrendador', c.id, 'Sí, está libre', clave()));
    await tocarAviso(c.i, 'MENSAJE_NUEVO', aCharla(c, c.i));
    await c.i.pide(() => compartirWhatsapp('inquilino', c.id));
    await tocarAviso(c.a, 'WHATSAPP_COMPARTIDO', aCharla(c, c.a));
    await c.a.pide(() => compartirWhatsapp('arrendador', c.id));
    await tocarAviso(c.i, 'WHATSAPP_COMPARTIDO', aCharla(c, c.i));
    await c.i.pide(() => cerrarConversacion('inquilino', c.id));
    await tocarAviso(c.a, 'CONVERSACION_CERRADA', aCharla(c, c.a));
  });

  it('los de una visita: propuesta, respondida, de hoy y cancelada', async () => {
    const c = await charla();
    const { visita } = await c.a.pide(() => proponerVisita(c.id, { horarios: [enHoras(30)], recibe: 'Eustaquio' }));
    await tocarAviso(c.i, 'VISITA_PROPUESTA', aCharla(c, c.i));
    await c.i.pide(() => escogerHorario(c.id, visita?.id ?? '', visita?.horarios[0] ?? ''));
    await tocarAviso(c.a, 'VISITA_RESPONDIDA', aCharla(c, c.a));
    await visitaDeHoy(c);
    await tareasDiarias();
    await tocarAviso(c.a, 'VISITA_HOY', aCharla(c, c.a));
    await tocarAviso(c.i, 'VISITA_HOY', aCharla(c, c.i));
    const otra = await c.a.pide(() => proponerVisita(c.id, { horarios: [enHoras(30)], recibe: 'Eustaquio' }));
    await c.a.pide(() => cancelarVisita('arrendador', c.id, otra.visita?.id ?? ''));
    await tocarAviso(c.i, 'VISITA_CANCELADA', aCharla(c, c.i));
  });

  it('el contrato listo abre el contrato, y a los demás que preguntaron se les dice que ya se arrendó', async () => {
    const c = await charla();
    const otra = await inquilino('Luz Marina');
    const suya = await pregunta(otra, c.codigo);
    await arrendarA(c);
    await tocarAviso(c.i, 'CONTRATO_PARA_ACEPTAR', aCharla(c, c.i, '/contrato'));
    await tocarAviso(otra, 'ANUNCIO_ARRENDADO', { pathname: '/charla/[id]', params: { id: suya.id } });
  });

  it('los del anuncio: por confirmar, en revisión y ya revisado', async () => {
    const p = await publicado();
    await dejarEnRevision(p);
    await tocarAviso(p.a, 'ANUNCIO_EN_REVISION', enAnuncio(p.anuncio.id));
    const ids = sql(`select id from "ReporteAnuncio" where anuncio_id = '${p.anuncio.id}'`).trim().split('\n');
    for (const id of ids) {
      const r = await red.pedir(`${direccionLocal()}/interno/reportes/${id}/resolver`, {
        method: 'POST',
        headers: { 'X-Tareas-Secret': 'solo-para-pruebas-locales', 'Content-Type': 'application/json' },
        body: JSON.stringify({ resultado: 'DESCARTADO' }),
      });
      // Al resolver el último que pesa, los demás pueden quedar resueltos con él.
      expect([200, 409]).toContain(r.status);
    }
    await tocarAviso(p.a, 'ANUNCIO_REVISADO', enAnuncio(p.anuncio.id));
    await saltarADia(16);
    await p.a.entrar();
    await tareasDiarias();
    await tocarAviso(p.a, 'ANUNCIO_POR_CONFIRMAR', enAnuncio(p.anuncio.id));
    expect(p.a.dice()).toContain('¿Sigue libre?');
  });

  it('lo que buscaba: uno abre ese anuncio y varios, la lista', async () => {
    const barrio = barrioNuevo();
    const i = await inquilino();
    await i.pide(() => guardarBusqueda({ zonas: [barrio], ciudad: 'Bogotá', frecuencia: 'UNA_VEZ_AL_DIA' } as Parameters<typeof guardarBusqueda>[0]));
    const a = await arrendador();
    const uno = await publicado(a, { barrio, fotos: ['sala.jpg'] });
    await saltarADia(1);
    await tareasDiarias();
    await i.entrar();
    await tocarAviso(i, 'BUSQUEDA_CON_ANUNCIOS', { pathname: '/mis-busquedas', params: { anuncio: uno.anuncio.id } });
    expect(i.salto?.a).toBe(`/anuncio/${uno.codigo}`);
    await a.entrar();
    await publicado(a, { barrio, fotos: ['sala.jpg'] });
    await publicado(a, { barrio, fotos: ['sala.jpg'] });
    await saltarADia(2);
    await tareasDiarias();
    await i.entrar();
    await tocarAviso(i, 'BUSQUEDA_CON_ANUNCIOS', '/mis-busquedas');
  });

  it('un cobro perdonado abre el arreglo y los dos entienden que ya no falta nada', async () => {
    const p = await pareja();
    const id = await arreglo(p, 20_000_000);
    await p.a.pide(() => proponerCobro(id, 10_000_000, 'Se dañó por un golpe'));
    const cobro = await cobroDe(p.i, id);
    await p.i.pide(() => responderCobro('inquilino', id, cobro.id, 'ACEPTO'));
    await p.a.pide(() => api.post(`/solicitudes-mantenimiento/${id}/cobros/${cobro.id}/perdonar`, { entiendo: true }));
    await tocarAviso(p.i, 'COBRO_ARREGLO_PERDONADO', { pathname: '/solicitud/[id]', params: { id } });
    expect(p.i.dice()).toContain('Te perdonaron lo que faltaba');
    await p.i.tocar('cobro-aceptado');
    await p.i.seguir();
    expect(p.i.dice()).toContain('Te perdonaron $100.000. No falta nada');
    expect(p.i.porId('pagar-cobro')).toBeUndefined();
    await p.a.abrir(`/mantenimiento/${id}`, { deCero: true });
    expect(p.a.dice()).toContain('Perdonaste lo que faltaba');
    // El servidor no deja proponer otro.
    expect(p.a.porId('proponer-cobro')).toBeUndefined();
    guardarEscenario('perdonado', {
      vive: { de: p.i, rutas: [`/solicitud/${id}`, `/solicitud/${id}/cobro?cobroId=${cobro.id}`] },
      arrienda: { de: p.a, rutas: [`/mantenimiento/${id}`, `/mantenimiento/${id}/cobro?cobroId=${cobro.id}`] },
    });
  });

  it('una invitación anulada solo informa', async () => {
    const i = await inquilino('Laura Gil');
    const a = await arrendador();
    const mes = (n: number) => mesHace(n).slice(0, 7);
    const { id } = await i.pide(() => crearMiArriendo({ lugar: 'La pieza', valor_centavos: 60_000_000, dia_pago: 1, desde: mes(3) }, clave()));
    const invitacion = await i.pide(() => invitar(id, { con_fotos: false, con_danos: false }));
    const codigo = invitacion.url.split('/i/')[1];
    await a.pide(async () => {
      const { id: cual, para_llenar: x } = await abrirInvitacion(codigo);
      await tomarInvitacion(cual, {
        codigo,
        lugar_nuevo: { nombre: x.lugar_nombre, direccion: 'Calle 8 # 9-10', ciudad: 'Cali', tipo: 'HABITACION' },
        inquilino_nuevo: { nombre: x.inquilino_nombre, telefono: '3155555555' },
        canon_centavos: x.canon_centavos,
        dia_pago: x.dia_pago,
        fecha_inicio: mesHace(3),
        cuentas_desde: mesHace(1),
        acuerdo: 'DE_PALABRA',
        pagos_recibidos: [],
      });
    });
    await i.pide(() => anularInvitacion(id, invitacion.id));
    await tocarAviso(a, 'INVITACION_ARRIENDO_ANULADA', null);
    expect(a.dice()).toContain('No se creó ningún contrato.');
  });
});

describe('el Inicio de quien arrienda', () => {
  it('la visita de hoy manda, en cuatro peticiones; en «Lo que te toca» está también quien espera', async () => {
    const c = await charla();
    await visitaDeHoy(c);
    await pregunta(await inquilino('Luz Marina'), c.codigo);
    await c.a.abrir('/panel', { deCero: true });
    expect(c.a.dice()).toContain('Hoy tienes una visita');
    expect(propias(c.a).filter((l) => !l.endsWith('/auth/capacidades')).sort()).toEqual(
      ['GET /alertas/conteo', 'GET /anuncios', 'GET /arrendadores/panel', 'GET /conversaciones'],
    );
    await c.a.tocar('Ver la visita');
    expect(c.a.salto?.a).toEqual(aCharla(c, c.a, '/visita'));
    await c.a.abrir('/pendientes', { deCero: true });
    expect(propias(c.a).length).toBeLessThanOrEqual(4);
    // Camilo también espera: su pregunta fue lo último que se escribió.
    expect(c.a.dice()).toContain('Responder a 2 personas');
    await c.a.tocar('tarea-preguntas');
    await c.a.seguir();
  });

  it('a quien no le sirvió ningún horario se le debe otro; y el servidor lento no cambia nada', async () => {
    const c = await charla();
    await c.a.pide(() => escribirMensaje('arrendador', c.id, 'Hola', clave()));
    const { visita } = await c.a.pide(() => proponerVisita(c.id, { horarios: [enHoras(30)], recibe: 'Eustaquio' }));
    await c.i.pide(() => ningunoSirve(c.id, visita?.id ?? ''));
    red.lenta(400);
    await c.a.abrir('/panel', { deCero: true });
    expect(c.a.dice()).toContain('No sirvió ningún horario');
    await c.a.tocar('Responder');
    expect(c.a.salto?.a).toEqual(aCharla(c, c.a));
  });

  it('«¿sigue libre?» y en revisión llevan a su anuncio; después de contar la versión ya no espera nada', async () => {
    const p = await publicado();
    await dejarEnRevision(p);
    await p.a.abrir('/panel', { deCero: true });
    expect(p.a.dice()).toContain('Tu anuncio está en revisión');
    await p.a.tocar('Verlo');
    await p.a.seguir();
    await p.a.tocar('Contar mi versión');
    await p.a.escribir('Tu versión', 'El lugar es mío.');
    await p.a.tocar('enviar-version');
    await p.a.abrir('/panel', { deCero: true });
    expect(p.a.dice()).toContain('No tienes nada pendiente');

    const q = await publicado();
    await saltarADia(16);
    await q.a.entrar();
    await q.a.abrir('/panel', { deCero: true });
    expect(q.a.dice()).toContain('¿Sigue libre?');
    await q.a.tocar('Responder');
    await q.a.seguir();
    await q.a.tocar('Sí, sigue libre');
    await q.a.abrir('/panel', { deCero: true });
    expect(q.a.dice()).toContain('No tienes nada pendiente');
  });
});

/** Quien ya vive en un lugar pregunta por otro. */
async function viveYBusca() {
  const p = await pareja();
  const a = await publicado();
  const { id } = await pregunta(p.i, a.codigo);
  return { ...a, i: p.i, id, suContrato: p.id } satisfies Charla & { suContrato: string };
}

it('el Inicio de quien vive en arriendo: la visita de hoy sin la dirección, el contrato por aceptar y «Buscar otro lugar»', async () => {
  const c = await viveYBusca();
  await visitaDeHoy(c);
  await c.i.abrir('/mi-panel', { deCero: true });
  expect(c.i.dice()).toContain('Hoy tienes una visita a las');
  expect(c.i.dice()).not.toContain(c.direccion);
  expect(propias(c.i).filter((l) => l.includes('/conversaciones'))).toEqual(['GET /inquilino/conversaciones']);
  await c.i.tocar('Ver la visita');
  expect(c.i.salto?.a).toEqual(aCharla(c, c.i, '/visita'));

  expect(c.i.porId('buscar-otro-lugar')).toBeUndefined();
  await c.i.pide(() => darAvisoInquilino(c.suContrato, 'Me mudo'));
  await arrendarA(c);
  await c.i.abrir('/mi-panel', { deCero: true });
  // La visita, que tiene hora, sigue de primera.
  await c.i.tocar(`por-responder-contrato-${c.id}`);
  expect(c.i.salto?.a).toEqual(aCharla(c, c.i, '/contrato'));
  await c.i.tocar('buscar-otro-lugar');
  expect(c.i.salto?.a).toBe('/buscar-arriendo');

  const d = await charla();
  await visitaDeHoy(d);
  await pregunta(await inquilino('Luz Marina'), d.codigo);
  const r = await publicado();
  await dejarEnRevision(r);
  const mio = await inquilino('Laura Gil');
  await mio.pide(() => crearMiArriendo({ lugar: 'La pieza', valor_centavos: 60_000_000, dia_pago: 1, desde: mesHace(3).slice(0, 7) }, clave()));
  const suya = { ...d, i: mio, id: (await pregunta(mio, d.codigo)).id };
  await visitaDeHoy(suya);
  await mio.abrir('/mi-panel', { deCero: true });
  // «Mi arriendo» y las conversaciones se piden una después de otra.
  await mio.calma();
  expect(mio.dice()).toContain('Hoy tienes una visita a las');
  expect(mio.porId('fila-del-mes')).toBeDefined();
  guardarEscenario('accesos', {
    vive: { de: c.i, rutas: ['/mi-panel', '/alertas'] },
    propio: { de: mio, rutas: ['/mi-panel'] },
    arrienda: { de: d.a, rutas: ['/panel', '/pendientes', '/alertas-arrendador'] },
    revision: { de: r.a, rutas: ['/panel'] },
  });
});

describe('cerrar la cuenta', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { spawn } = require('node:child_process') as {
    spawn(p: string, a: string[], o: object): { stdin: { end(t: string): void }; kill(): void; on(e: 'exit', f: () => void): void };
  };
  const cerrar = async (quien: Persona) => {
    await quien.abrir(quien.tipo === 'arrendador' ? '/tus-datos' : '/mis-datos', { deCero: true });
    await quien.tocar('casilla-entiendo');
    await quien.escribir('Tu contraseña', CONTRASENA);
    await quien.tocar('boton-decision');
  };
  const cuenta = (quien: Persona) => sql(`select count(*) from "${quien.tipo === 'arrendador' ? 'Arrendador' : 'Inquilino'}" where correo = '${quien.correo}'`).trim();

  it('quien arrienda, con anuncios: se quitan, y a quien preguntó se le avisa; la respuesta se pierde', async () => {
    const c = await charla();
    await conVisita(c);
    red.cortarDespues('POST /cuenta/baja');
    await cerrar(c.a);
    expect(cuenta(c.a)).toBe('0');
    const [suya] = (await c.i.pide(() => listarConversaciones('inquilino'))).items;
    expect(suya).toMatchObject({ estado: 'CERRADA', visita: { estado: 'CANCELADA' } });
    await tocarAviso(c.i, 'CONVERSACION_CERRADA', aCharla(c, c.i));
  });

  it('quien busca: se borra lo que guardó, sus búsquedas y lo que escribió, como dice la pantalla', async () => {
    const c = await charla();
    await c.i.pide(() => guardarAnuncio(c.codigo));
    await c.i.pide(() => guardarBusqueda({ ciudad: 'Bogotá', frecuencia: 'APENAS_SALGA' } as Parameters<typeof guardarBusqueda>[0]));
    const quien = sql(`select id from "Inquilino" where correo = '${c.i.correo}'`).trim();
    await cerrar(c.i);
    expect(cuenta(c.i)).toBe('0');
    expect(sql(`select (select count(*) from "AnuncioGuardado" where inquilino_id = '${quien}') + (select count(*) from "BusquedaGuardada" where inquilino_id = '${quien}')`).trim()).toBe('0');
    const [suya] = (await c.a.pide(() => listarConversaciones('arrendador'))).items;
    expect(suya).toMatchObject({ estado: 'CERRADA', quien_busca: { nombre: 'Cuenta cerrada' } });
    expect(suya.ultimo_mensaje?.borrado).toBe(true);
  });

  it('503 CUENTA_OCUPADA: sigue abierta, lo dice, y repetir la cierra', async () => {
    const c = await charla();
    // Algo suyo guardándose: una transacción que tiene su fila tomada.
    const ocupa = spawn('psql', ['-h', '127.0.0.1', '-U', 'nube', `rentcheck_test_${carril()}`, '-qtA'], {
      env: { ...process.env, PGPASSWORD: 'nube' },
      stdio: ['pipe', 'ignore', 'ignore'],
    });
    ocupa.stdin.end(`begin; select 1 from "Inquilino" where correo = '${c.i.correo}' for update; select pg_sleep(60);`);
    await new Promise((r) => setTimeout(r, 500));
    await cerrar(c.i);
    expect(red.ultima('POST /cuenta/baja')?.respuesta).toMatchObject({ codigo: 'CUENTA_OCUPADA' });
    expect(c.i.dice()).toContain('Tu cuenta sigue abierta');
    expect(cuenta(c.i)).toBe('1');
    const suelta = new Promise<void>((r) => ocupa.on('exit', r));
    sql(`select pg_terminate_backend(pid) from pg_stat_activity where query like '%pg_sleep(60)%' and pid <> pg_backend_pid()`);
    await suelta;
    await tocarYa(c.i, 'boton-decision');
    await hasta(c.i, () => cuenta(c.i) === '0');
  });
});
