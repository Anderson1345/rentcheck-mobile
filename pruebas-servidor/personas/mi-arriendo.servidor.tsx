// «Mi arriendo»: quien vive ahí lleva sus anotaciones, invita a quien le arrienda y, si dice que sí, nace el contrato.
import { listarContratos, obtenerEstadoCuenta } from '../../src/api/contratos';
import { abrirInvitacion, tomarInvitacion } from '../../src/api/invitaciones';
import { anotarPagoPropio, crearMiArriendo, invitar, listarMisArriendos, obtenerMiArriendo } from '../../src/api/miArriendo';
import { compartidos, elegir } from '../archivos';
import { arrendador, clave, enDias, inquilino, mesHace, type Persona } from '../personas';
import { red } from '../red';
import { anotar, anotarTexto, contestar, estaMarcada, marcar, mensajes, mientras, paginaPublica, ponerFecha, ver } from './comun';

let i: Persona;
let a: Persona;
let id: string;
beforeAll(async () => {
  a = await arrendador();
  i = await inquilino();
});
const mio = () => i.pide(() => obtenerMiArriendo(id));

it('empieza a llevarlo desde el Inicio sin contrato', async () => {
  await ver(i, '/mi-panel', { deCero: true });
  await ver(i, '/mas');
  await ver(i, '/mis-arriendos');
  await ver(i, '/mi-arriendo/nuevo');
  await i.tocar('Empezar');
  anotar(i, 'nuevo con errores');
  await i.escribir('¿Cómo le dices al lugar?', 'Mi apartamento');
  await i.escribir('¿Cuánto pagas al mes?', '900000');
  await i.escribir('¿Quién te arrienda? (opcional)', 'Don Álvaro');
  await marcar(i, 'dia-5').catch((e) => anotar(i, String(e)));
  await i.cambiar('Anotas desde');
  await ponerFecha(i, 'Desde qué mes', mesHace(4));
  red.cortarDespues('POST /inquilino/mi-arriendo');
  await i.tocar('Empezar');
  anotar(i, 'cortado');
  await i.tocar('Empezar');
  anotar(i, 'creado');
  const lista = await i.pide(listarMisArriendos);
  expect(lista).toHaveLength(1);
  id = lista[0].id;
  await i.seguir();
  anotar(i, 'propio');
});

it('anota pagos', async () => {
  await ver(i, `/mi-arriendo/${id}/pagos`);
  await ver(i, `/mi-arriendo/${id}/mes?mes=${mesHace(1).slice(0, 7)}`);
  await ver(i, `/mi-arriendo/${id}/pago?mes=${mesHace(1).slice(0, 7)}`);
  await i.tocar('Guardar');
  anotar(i, 'pago con error');
  await marcar(i, 'Transferencia');
  elegir('comprobante.jpg');
  await i.tocar('Elegir foto');
  await i.escribir('Una nota para ti (opcional)', 'Lo mandé por el banco');
  await i.tocar('Guardar');
  anotar(i, 'pago guardado');
  await ver(i, `/mi-arriendo/${id}/mes?mes=${mesHace(1).slice(0, 7)}`);
  expect((await mio()).pagos).toHaveLength(1);
});

it('anula un pago y lo anota bien, y anota otro en efectivo', async () => {
  const [malo] = (await mio()).pagos;
  await i.abrir(`/mi-arriendo/${id}/mes?mes=${mesHace(1).slice(0, 7)}`);
  await i.tocar(`anular-${malo.id}`);
  await contestar(i, 'Anularla');
  anotar(i, 'mes con anulado');
  await i.tocar('ver-anulados');
  anotar(i, 'ver anulados');
  for (const [mes, medio] of [[1, 'Transferencia'], [2, 'Efectivo'], [3, 'Otro']] as const) {
    await i.abrir(`/mi-arriendo/${id}/pago?mes=${mesHace(mes).slice(0, 7)}`);
    await marcar(i, medio);
    await i.tocar('Guardar');
  }
  expect((await mio()).pagos.filter((p) => !p.anulado_en)).toHaveLength(3);
});

it('anota un daño y le pone fotos', async () => {
  await ver(i, `/mi-arriendo/${id}/danos`);
  await i.tocar('anotar-dano');
  await i.seguir();
  anotar(i, 'dano nuevo');
  await i.tocar('Guardar');
  await i.escribir('¿Qué pasó?', 'Gotea la llave de la cocina');
  await ponerFecha(i, '¿Qué día avisaste? (opcional)', enDias(-20));
  await i.escribir('¿Cómo le avisaste? (opcional)', 'Por WhatsApp');
  await i.tocar('Guardar');
  anotar(i, 'dano guardado');
  elegir('cocina.jpg');
  await i.tocar('Tomar foto');
  anotar(i, 'dano con foto');
  await i.tocar('Listo');
  await ver(i, `/mi-arriendo/${id}/danos`);
});

it('guarda fotos del lugar', async () => {
  await ver(i, `/mi-arriendo/${id}/fotos`);
  await marcar(i, 'Cocina');
  elegir('cocina.jpg');
  await i.tocar('Tomar foto');
  await marcar(i, 'Sala');
  elegir('sala.jpg');
  await i.tocar('Elegir de la galería');
  anotar(i, 'fotos propias');
});

it('borrar el nombre de quien le arrienda lo borra', async () => {
  await ver(i, `/mi-arriendo/${id}/editar`);
  await i.escribir('¿Quién te arrienda? (opcional)', '');
  await i.tocar('Guardar');
  expect((await mio()).nombre_arrendador).toBeNull();
  await ver(i, `/mi-arriendo/${id}/invitar`);
  await i.abrir(`/mi-arriendo/${id}/editar`);
  await i.escribir('¿Quién te arrienda? (opcional)', 'Marta');
  await i.tocar('Guardar');
  expect((await mio()).nombre_arrendador).toBe('Marta');
});

let url = '';
it('invita, y la dirección se ve una sola vez', async () => {
  await ver(i, `/mi-arriendo/${id}/invitar`);
  await marcar(i, 'con-fotos');
  await marcar(i, 'con-danos');
  await i.tocar('crear-invitacion');
  anotar(i, 'invitacion creada');
  url = /https?:\S+/.exec(mensajes.at(-1) ?? '')?.[0] ?? '';
  expect(url).toMatch(/\/i\//);
  await ver(i, `/mi-arriendo/${id}/invitar`);
  await ver(i, `/mi-arriendo/${id}`);
  const p = await paginaPublica(url);
  anotarTexto('pagina', p.html);
});

it('quien arrienda la abre, marca los pagos y la envía', async () => {
  await ver(a, '/panel', { deCero: true });
  await ver(a, '/contrato/ya-vive');
  await ver(a, '/invitacion');
  await a.tocar('abrir-invitacion');
  await a.escribir('El enlace o el código', 'https://ejemplo.test/i/nada-que-ver-aqui');
  await a.tocar('abrir-invitacion');
  anotar(a, 'codigo malo');
  await a.escribir('El enlace o el código', `Hola. ¿Los puedes mirar? ${url}`);
  await a.tocar('abrir-invitacion');
  anotar(a, 'mirar');
  await a.tocar('ver-fotos');
  await a.tocar('ver-danos');
  anotar(a, 'mirar fotos y daños');
  await marcar(a, 'Noviembre');
  await marcar(a, 'Octubre');
  await a.tocar('seguir-invitacion');
  await a.tocar('seguir-existente');
  anotar(a, 'datos 0 con errores');
  await a.escribir('Dirección', 'Calle 8 # 9-10');
  await a.escribir('Ciudad', 'Ibagué');
  await marcar(a, 'Apartamento');
  await a.escribir('Celular', '3155555555');
  await a.tocar('seguir-existente');
  anotar(a, 'datos 1');
  await marcar(a, 'De palabra');
  await a.tocar('seguir-existente');
  anotar(a, 'datos 2');
  await a.tocar('seguir-existente');
  anotar(a, 'revisar');
  red.cortarDespues('/tomar');
  await a.tocar('enviar-invitacion');
  anotar(a, 'enviar cortado');
  await a.tocar('enviar-invitacion');
  anotar(a, 'enviada');
  await ver(a, '/invitaciones');
  await ver(a, '/panel', { deCero: true });
  await ver(a, '/contratos-arrendador');
});

it('quien vive ahí mira lo que le proponen; si cambia, lo vuelve a mirar', async () => {
  await ver(i, '/mi-panel', { deCero: true });
  await ver(i, '/alertas');
  await i.abrir('/mi-panel');
  await i.tocar('invitacion-tomada');
  await i.seguir();
  anotar(i, 'quien arrienda');
});

/** Quien arrienda la toma otra vez con otros datos, desde su cuenta, mientras la otra pantalla sigue abierta. */
async function corregirSinCerrar(cambios: Partial<Parameters<typeof tomarInvitacion>[1]>, recibidos = 2) {
  const codigo = url.split('/i/')[1];
  await mientras(i, a, async () => {
    const abierta = await abrirInvitacion(codigo);
    const p = abierta.para_llenar;
    await tomarInvitacion(abierta.id, {
      codigo,
      lugar_nuevo: { nombre: p.lugar_nombre, direccion: 'Calle 8 # 9-10', ciudad: 'Ibagué', tipo: 'APARTAMENTO' },
      inquilino_nuevo: { nombre: p.inquilino_nombre, telefono: '3155555555' },
      canon_centavos: p.canon_centavos,
      dia_pago: p.dia_pago,
      fecha_inicio: mesHace(4),
      cuentas_desde: mesHace(4),
      acuerdo: 'DE_PALABRA',
      pagos_recibidos: abierta.pagos.slice(0, recibidos).map((x) => x.id),
      ...cambios,
    });
  });
}

it('si cambia mientras la mira, la app muestra lo nuevo y suelta la casilla; al decir que sí, nace el contrato', async () => {
  await i.abrir(`/mi-arriendo/${id}/quien-arrienda`, { deCero: true });
  await marcar(i, 'casilla-entiendo');
  const hecho = i.controlador.obtenerToken();
  expect(hecho).toBeTruthy();
  await corregirSinCerrar({ canon_centavos: 95_000_000, cuentas_desde: mesHace(3) });
  await i.tocar('boton-decision');
  anotar(i, 'propuesta cambio');
  expect(i.dice()).toContain('Cambió lo que te propone');
  expect(i.dice()).toContain('$950.000, el día 5');
  expect(estaMarcada(i, 'casilla-entiendo')).toBe(false);
  await marcar(i, 'casilla-entiendo');
  red.cortarDespues('/respuesta');
  await i.tocar('boton-decision');
  anotar(i, 'si cortado');
  // Quedó hecho aunque la respuesta se perdió: la app lo dice.
  expect(i.dice()).toContain('Ya tienes tu contrato');
  await i.tocar('entrar-al-contrato');
  expect(i.salto?.a).toBe('/mi-panel');
});

it('las dos cuentas ven el mismo contrato', async () => {
  await ver(i, '/mi-panel', { deCero: true });
  await ver(i, '/mas');
  await ver(i, '/mis-arriendos');
  await ver(i, `/mi-arriendo/${id}`);
  await ver(i, `/mi-arriendo/${id}/quien-arrienda`);
  await ver(a, '/invitaciones', { deCero: true });
  await ver(a, '/alertas-arrendador');
  await ver(a, '/panel');
  const [c] = await a.pide(listarContratos);
  await ver(a, `/contrato/${c.id}`);
  const deA = await a.pide(() => obtenerEstadoCuenta(c.id));
  // Se paga el 5: antes de ese día el mes de hoy está pendiente y el que viene no ha salido.
  const yaPasoElDia = Number(enDias(0).slice(8)) > 5;
  expect(deA.periodos.map((x) => x.estado)).toEqual(['VENCIDO', 'PARCIAL', 'PARCIAL', ...(yaPasoElDia ? ['VENCIDO'] : []), 'PENDIENTE']);
});

describe('otras salidas', () => {
  /** Con sus anotaciones hechas por la API: aquí importa lo que pasa con la invitación. */
  async function conInvitacion(meses: number[], desde = 6) {
    const quien = await inquilino('Laura Gil');
    const { id: suyo } = await quien.pide(() =>
      crearMiArriendo({ lugar: 'La pieza', valor_centavos: 60_000_000, dia_pago: 1, desde: mesHace(desde).slice(0, 7) }, clave()),
    );
    for (const m of meses) {
      await quien.pide(() =>
        anotarPagoPropio(
          suyo,
          { mes: mesHace(m).slice(0, 7), valor_centavos: 60_000_000, fecha: mesHace(m) > enDias(0) ? enDias(0) : mesHace(m), medio: 'EFECTIVO' },
          null,
          clave(),
        ),
      );
    }
    const creada = await quien.pide(() => invitar(suyo, { con_fotos: false, con_danos: false }));
    return { quien, suyo, url: creada.url, invitacionId: creada.id };
  }
  /** Quien arrienda hace todo el camino por las pantallas, marcando esos pagos. */
  async function tomar(quien: Persona, enlace: string, marcados: string[]) {
    await quien.abrir('/invitacion', { deCero: true });
    await quien.escribir('El enlace o el código', enlace);
    await quien.tocar('abrir-invitacion');
    for (const m of marcados) await marcar(quien, m);
    await quien.tocar('seguir-invitacion');
    await quien.escribir('Dirección', 'Calle 1 # 2-3');
    await quien.escribir('Ciudad', 'Cali');
    await marcar(quien, 'Habitación');
    await quien.escribir('Celular', '3101112233');
    await quien.tocar('seguir-existente');
    await marcar(quien, 'De palabra');
    await quien.tocar('seguir-existente');
    await quien.tocar('seguir-existente');
  }

  it('los meses de antes del primer pago anotado no nacen como deuda', async () => {
    const { quien, suyo, url: enlace } = await conInvitacion([1, 0]);
    const otra = await arrendador('Rosa Vera');
    await tomar(otra, enlace, ['recibi-todos']);
    anotar(otra, 'revisar sin deuda');
    await otra.tocar('enviar-invitacion');
    await quien.abrir(`/mi-arriendo/${suyo}/quien-arrienda`, { deCero: true });
    anotar(quien, 'propuesta sin deuda');
    expect(quien.dice()).toContain('No quedaría nada vencido.');
    await marcar(quien, 'casilla-entiendo');
    await quien.tocar('boton-decision');
    anotar(quien, 'aceptó');
    expect(quien.dice()).toContain('Los 2 pagos que marcó ya tienen recibo.');
    const [c] = await otra.pide(listarContratos);
    expect(c.estado_pago).toBe('AL_DIA');
    await quien.abrir('/mi-panel', { deCero: true });
    expect(quien.dice()).not.toContain('Debes');
  });

  it('sin ningún pago anotado se empieza de cero', async () => {
    const { quien, suyo, url: enlace } = await conInvitacion([]);
    const otra = await arrendador('Rosa Vera');
    await tomar(otra, enlace, []);
    await otra.tocar('enviar-invitacion');
    await quien.abrir(`/mi-arriendo/${suyo}/quien-arrienda`, { deCero: true });
    anotar(quien, 'propuesta sin pagos');
    expect(quien.dice()).toContain('No quedaría nada vencido.');
  });

  it('«No es» no crea nada, y se puede invitar otra vez', async () => {
    const { quien, suyo, url: enlace } = await conInvitacion([1]);
    const otra = await arrendador('Rosa Vera');
    await tomar(otra, enlace, []);
    await otra.tocar('enviar-invitacion');
    await quien.abrir(`/mi-arriendo/${suyo}/quien-arrienda`, { deCero: true });
    await quien.tocar('no-es');
    anotar(quien, 'no es');
    await ver(quien, `/mi-arriendo/${suyo}/quien-arrienda`);
    await ver(quien, `/mi-arriendo/${suyo}`);
    await ver(quien, `/mi-arriendo/${suyo}/invitar`);
    await ver(otra, '/invitaciones', { deCero: true });
    await ver(otra, '/alertas-arrendador');
    expect(await otra.pide(listarContratos)).toEqual([]);
    await otra.abrir('/invitacion');
    await otra.escribir('El enlace o el código', enlace);
    await otra.tocar('abrir-invitacion');
    expect(otra.dice()).toContain('Esa invitación no abre');
  });

  it('responder desde el enlace, sin cuenta, solo marca; anular la invitación cierra el enlace', async () => {
    const { quien, suyo, url: enlace } = await conInvitacion([2, 1]);
    const pagina = await paginaPublica(enlace);
    const casillas = [...pagina.html.matchAll(/name="(p_[0-9a-f]+)"/g)].map((x) => x[1]);
    const vistos = /name="vistos" value="([^"]*)"/.exec(pagina.html)?.[1] ?? '';
    const r = await paginaPublica(enlace, { [casillas[0]]: 'on', vistos });
    expect(r.estado).toBeLessThan(400);
    await ver(quien, `/mi-arriendo/${suyo}`, { deCero: true });
    await ver(quien, `/mi-arriendo/${suyo}/mes?mes=${mesHace(1).slice(0, 7)}`);
    await ver(quien, `/mi-arriendo/${suyo}/mes?mes=${mesHace(2).slice(0, 7)}`);
    await ver(quien, `/mi-arriendo/${suyo}/invitar`);
    await quien.tocar('anular-invitacion');
    await contestar(quien, 'Anularla');
    anotar(quien, 'anulada');
    expect((await paginaPublica(enlace)).estado).toBe(404);
  });

  it('el PDF baja y se comparte; dejar de llevarlo lo deja solo para mirar', async () => {
    const { quien, suyo } = await conInvitacion([1]);
    await quien.abrir(`/mi-arriendo/${suyo}`, { deCero: true });
    await quien.tocar('Descargar todo en PDF');
    anotar(quien, 'pdf');
    expect(compartidos.at(-1)?.tipo).toBe('application/pdf');
    await quien.abrir(`/mi-arriendo/${suyo}`);
    await quien.tocar('terminar-propio');
    anotar(quien, 'hoja terminar');
    await marcar(quien, 'casilla-entiendo');
    await quien.tocar('boton-decision');
    anotar(quien, 'terminado');
    await ver(quien, '/mi-panel', { deCero: true });
    await ver(quien, '/mis-arriendos');
    await ver(quien, `/mi-arriendo/${suyo}/pagos`);
    await ver(quien, `/mi-arriendo/${suyo}/pago`);
    await marcar(quien, 'Efectivo');
    await quien.tocar('Guardar');
    anotar(quien, 'pago en cerrado');
  });
});
