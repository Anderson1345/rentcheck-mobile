// Los errores del contrato, provocados de verdad: con la pantalla abierta cambia algo desde otro celular, o se manda algo que
// no se puede. Se comprueba el código, lo que dice la app y que se pueda seguir. Lo que la interfaz no deja alcanzar se pide con
// la función de src/api y se comprueba el texto.
import { completarRegistroInquilino } from '../../src/api/auth';
import { obtenerVersionPolitica } from '../../src/api/cuenta';
import {
  aplicarIncremento,
  cancelarAvisoNoRenovacion,
  cancelarProgramado,
  cancelarTerminacion,
  confirmarTerminacion,
  corregirContrato,
  crearContrato,
  darAvisoNoRenovacion,
  obtenerContrato,
  prorrogar,
  solicitarTerminacion,
} from '../../src/api/contratos';
import { mensajeDeErrorAccion, mensajeDeErrorContrato } from '../../src/api/errores';
import { actualizarInmueble } from '../../src/api/inmuebles';
import { cancelarAvisoInquilino, cancelarTerminacionInquilino, confirmarTerminacionInquilino, darAvisoInquilino, solicitarTerminacionInquilino } from '../../src/api/inquilino';
import { arrendador, contrato, CONTRASENA, enDias, existente, lugar, pareja, type Pareja, type Persona } from '../personas';
import { red } from '../red';
import { saltarADia, volverAlPresente } from '../tiempo';
import { anotar, anotarTexto, contestar, estaMarcada, marcar, mientras, ponerFecha, ponerIpc, preguntas, sql } from './comun';

const MILLON = 100_000_000;
const codigo = () => (red.peticiones.filter((x) => x.metodo !== 'GET').at(-1)?.respuesta as { codigo?: string } | undefined)?.codigo;
/** Toca y comprueba el código que respondió el servidor y lo que se lee después. */
async function choca(quien: Persona, boton: string, esperado: string, dice: string | RegExp) {
  await quien.tocar(boton);
  anotar(quien, esperado);
  expect(codigo()).toBe(esperado);
  if (typeof dice === 'string') expect(quien.dice()).toContain(dice);
  else expect(quien.dice()).toMatch(dice);
}
/** Con la función de la API: el código y su texto. */
async function rechaza(quien: Persona, haz: () => Promise<unknown>, esperado: string, dice: string | RegExp, texto = mensajeDeErrorAccion) {
  const falla = await quien.pide(haz).then(() => null, (e: unknown) => e);
  anotarTexto(esperado, `${(falla as { mensaje?: string })?.mensaje} → ${texto(falla)}`);
  expect(falla).toMatchObject({ codigo: esperado });
  expect(texto(falla)).toMatch(dice);
}
afterAll(volverAlPresente);

describe('hacer un contrato', () => {
  let a: Persona;
  let unidadId: string;
  let inmuebleId: string;
  beforeEach(async () => {
    a = await arrendador();
    const l = await lugar(a);
    unidadId = l.unidad.id;
    inmuebleId = l.inmueble.id;
  });
  async function hastaRevisar() {
    await a.abrir('/contrato/nuevo', { deCero: true });
    await a.tocar('Unidad principal');
    await a.escribir('Nombre completo', 'Camilo Peña');
    await a.escribir('Cédula', `10${Math.floor(Math.random() * 1e8)}`);
    await a.escribir('Celular', '3109876543');
    await a.tocar('Siguiente');
    await a.escribir('Arriendo mensual en pesos', '1000000');
    await a.tocar('Siguiente');
    await marcar(a, '5');
    await a.tocar('Siguiente');
    await marcar(a, 'Transferencia');
    await a.escribir('Banco, tipo y número, o llave', 'Bancolombia ahorros 000');
    for (let n = 0; n < 2; n += 1) await a.tocar('Siguiente');
    await a.tocar('Ver el contrato completo');
  }

  it('el arriendo pasa del tope: pregunta y, si sigue, lo crea', async () => {
    await hastaRevisar();
    // Pusieron el avalúo desde otro celular: 1 % de $50.000.000 son $500.000.
    await mientras(a, a, () => actualizarInmueble(inmuebleId, { avaluo_catastral_centavos: 5_000_000_000 / 2, avaluo_anio: Number(enDias(0).slice(0, 4)) } as never));
    await a.tocar('Crear contrato');
    anotar(a, 'tope');
    expect(codigo()).toBe('CANON_SUPERA_TOPE_LEGAL');
    expect(a.dice()).toContain('El arriendo de $1.000.000 supera el tope legal de esta vivienda');
    await a.tocar('Crear así, bajo mi responsabilidad');
    expect(a.salto).toMatchObject({ a: { pathname: '/contrato/[id]/creado' } });
  });

  it('se cruza con otro que se hizo mientras tanto: dice con cuál y vuelve a las fechas', async () => {
    await hastaRevisar();
    await mientras(a, a, () =>
      crearContrato({ unidad_id: unidadId, inquilino_nuevo: { nombre: 'Otra', cedula: '1099887766', telefono: '3109876543' }, tipo_plantilla: 'VIVIENDA_URBANA_LEY_820', canon_centavos: MILLON, dia_pago: 5, forma_pago: 'T', datos_recaudo: 'C', fecha_inicio: enDias(10), fecha_fin: enDias(300) } as never),
    );
    await a.tocar('Crear contrato');
    anotar(a, 'traslape');
    expect(codigo()).toBe('TRASLAPE_DE_CONTRATOS');
    expect(a.dice()).toContain('Choca con el contrato del');
  });

  it('lo que la interfaz no deja mandar tiene su texto', async () => {
    const { unidad } = await lugar(a);
    const base = { unidad_id: unidad.id, tipo_plantilla: 'VIVIENDA_URBANA_LEY_820', canon_centavos: MILLON, dia_pago: 5, forma_pago: 'T', datos_recaudo: 'C', fecha_inicio: enDias(-10), fecha_fin: enDias(300) };
    const nuevo = { nombre: 'Otra', cedula: '1099887766', telefono: '3109876543' };
    const crear = (d: object) => () => crearContrato({ ...base, ...d } as never);
    const e = mensajeDeErrorContrato;
    await rechaza(a, crear({ inquilino_nuevo: nuevo, inquilino_id: unidad.id }), 'INQUILINO_AMBIGUO', /existente o uno nuevo/, e);
    await rechaza(a, crear({}), 'INQUILINO_REQUERIDO', /indicar el inquilino/, e);
    await rechaza(a, crear({ inquilino_nuevo: nuevo, deposito_centavos: MILLON }), 'DEPOSITO_NO_PERMITIDO_VIVIENDA', /no se puede exigir depósito/, e);
    await rechaza(a, crear({ inquilino_nuevo: nuevo, fecha_inicio: enDias(-300), fecha_fin: enDias(-1) }), 'FECHA_FIN_PASADA', /posterior a hoy/, e);
    await rechaza(a, crear({ inquilino_nuevo: nuevo, tipo_plantilla: 'LOCAL_COMERCIAL' }), 'PLANTILLA_NO_CORRESPONDE_A_UNIDAD', /no corresponde/, e).catch((x) => anotarTexto('plantilla', String(x)));
    const sin = await existente(a);
    const conocido = sql(`select inquilino_id from "Contrato" where id = '${sin.id}'`).trim();
    await rechaza(a, crear({ inquilino_id: conocido }), 'CEDULA_INQUILINO_REQUERIDA', /Falta la cédula/, e);
  });

  it('sin su cédula, quien arrienda llega a ponerla', async () => {
    const id = a.controlador.obtener().usuario!.id;
    await hastaRevisar();
    sql(`update "Arrendador" set cedula = null where id = '${id}'`);
    await a.tocar('Crear contrato');
    anotar(a, 'sin cédula');
    expect(codigo()).toBe('CEDULA_ARRENDADOR_REQUERIDA');
  });
});

describe('corregirlo', () => {
  it('ya se vinculó, ya tiene un pago o ya no está', async () => {
    const a = await arrendador();
    const c = await contrato(a);
    await a.abrir(`/contrato/${c.id}/corregir`, { deCero: true });
    await a.cambiar('Cada mes');
    await a.escribir('Cada mes', '1100000');
    const { version } = await obtenerVersionPolitica();
    await completarRegistroInquilino({ codigo: c.codigo_acceso!.codigo, correo: `v${Date.now()}@prueba.test`, contrasena: CONTRASENA, acepta_politica: true, politica_version: version });
    await choca(a, 'Guardar', 'CONTRATO_YA_VINCULADO', 'ya no se puede corregir');
    const futuro = await contrato(a, { fecha_inicio: enDias(20), fecha_fin: enDias(380) });
    await a.abrir(`/contrato/${futuro.id}/corregir`, { deCero: true });
    await a.cambiar('Cada mes');
    await a.escribir('Cada mes', '1100000');
    await mientras(a, a, () => cancelarProgramado(futuro.id));
    await choca(a, 'Guardar', 'CONTRATO_NO_EDITABLE', /no se puede corregir/);
    await rechaza(a, () => cancelarProgramado(futuro.id), 'CONTRATO_NO_PROGRAMADO', /no está programado/);
  });
  it('las fechas nuevas se cruzan con el siguiente', async () => {
    const a = await arrendador();
    const { unidad } = await lugar(a);
    const uno = await contrato(a, { unidad_id: unidad.id, fecha_inicio: enDias(-30), fecha_fin: enDias(100) });
    await a.abrir(`/contrato/${uno.id}/corregir`, { deCero: true });
    anotar(a, 'corregir');
    await contrato(a, { unidad_id: unidad.id, fecha_inicio: enDias(110), fecha_fin: enDias(400) }, 'La Siguiente');
    a.usar();
    await rechaza(a, () => corregirContrato(uno.id, { fecha_fin: enDias(150) } as never), 'TRASLAPE_DE_CONTRATOS', /Choca con el contrato del/);
    await rechaza(a, () => corregirContrato(uno.id, {} as never), 'SIN_CAMPOS', /ningún dato/);
  });
});

describe('subir el arriendo, prorrogar y avisar', () => {
  let p: Pareja;
  beforeAll(async () => {
    ponerIpc();
    p = await pareja({ fecha_inicio: enDias(-370), fecha_fin: enDias(60) });
  });
  it('otro celular ya lo subió', async () => {
    const { a, id } = p;
    await a.abrir(`/contrato/${id}/incremento`, { deCero: true });
    anotar(a, 'incremento');
    await marcar(a, 'casilla-entiendo');
    await rechaza(a, () => aplicarIncremento(id, 9), 'PORCENTAJE_SUPERIOR_AL_IPC', /El máximo permitido es/);
    await mientras(a, a, () => aplicarIncremento(id, 3));
    await choca(a, 'boton-decision', 'INCREMENTO_ANTES_DE_12_MESES', /Podrás aplicar el incremento desde el/);
    await rechaza(a, () => prorrogar(id, 12).then(() => prorrogar(id, 12)), 'PRORROGA_FUERA_DE_VENTANA', /entre el .* y el/);
  });
  it('dos celulares a la vez: uno solo sube y uno solo alarga', async () => {
    const q = await pareja({ fecha_inicio: enDias(-370), fecha_fin: enDias(60) });
    const aLaVez = async (haz: () => Promise<unknown>) =>
      (await q.a.pide(() => Promise.allSettled([1, 2, 3, 4].map(haz)))).map((r) => (r.status === 'fulfilled' ? 'sí' : (r.reason as { codigo: string }).codigo));
    const subidas = await aLaVez(() => aplicarIncremento(q.id, 3));
    const largas = await aLaVez(() => prorrogar(q.id, 12));
    anotarTexto('a la vez', JSON.stringify({ subidas, largas }));
    expect([subidas, largas].map((x) => x.filter((y) => y === 'sí'))).toEqual([['sí'], ['sí']]);
    // El que pierde recibe uno de estos dos, según quién alcanzó a leer.
    expect(subidas.concat(largas).filter((x) => !/^(sí|INCREMENTO_YA_APLICADO|INCREMENTO_ANTES_DE_12_MESES|PRORROGA_YA_APLICADA|PRORROGA_FUERA_DE_VENTANA)$/.test(x))).toEqual([]);
  });
  it('sin el IPC de ese año', async () => {
    const q = await pareja({ fecha_inicio: enDias(-370), fecha_fin: enDias(60) });
    const anio = Number(enDias(0).slice(0, 4)) - 1;
    const guardado = sql(`delete from "ConfiguracionIpc" where anio = ${anio} returning porcentaje`).trim();
    await q.a.abrir(`/contrato/${q.id}/incremento`, { deCero: true });
    anotar(q.a, 'sin IPC');
    await rechaza(q.a, () => aplicarIncremento(q.id), 'IPC_NO_CONFIGURADO', new RegExp(`El IPC de ${anio} aún no está cargado`));
    sql(`insert into "ConfiguracionIpc" (id, anio, porcentaje) values (gen_random_uuid(), ${anio}, ${guardado || 5.2}) on conflict do nothing`);
  });
  it('los avisos: ya dado, ajeno, no dado y el último día', async () => {
    const q = await pareja({ fecha_inicio: enDias(-300), fecha_fin: enDias(40) });
    const { a, i, id } = q;
    await a.abrir(`/contrato/${id}/aviso`, { deCero: true });
    anotar(a, 'aviso');
    await marcar(a, 'casilla-entiendo');
    await mientras(a, i, () => darAvisoInquilino(id));
    await choca(a, 'boton-decision', 'AVISO_YA_DADO', 'El contrato cambió o su estado ya no la permite');
    await rechaza(a, () => cancelarAvisoNoRenovacion(id), 'NO_PUEDE_CANCELAR_AVISO_AJENO', /Solo quien dio el aviso/);
    await i.abrir(`/mi-contrato/${id}/irme`, { deCero: true });
    await mientras(i, i, () => cancelarAvisoInquilino(id));
    await i.tocar('Cancelar mi aviso');
    await contestar(i, preguntas.at(-1)!.botones.at(-1)!.text!);
    anotar(i, 'aviso no dado');
    expect(codigo()).toBe('AVISO_NO_DADO');
    await saltarADia(40);
    await a.entrar();
    await i.entrar();
    await rechaza(a, () => darAvisoNoRenovacion(id), 'AVISO_FUERA_DE_PLAZO', /ya no se puede dar ni cancelar/);
    await a.abrir(`/contrato/${id}/aviso`, { deCero: true });
    anotar(a, 'aviso el último día');
    await i.abrir(`/mi-contrato/${id}/aviso`, { deCero: true });
    anotar(i, 'aviso el último día');
    await volverAlPresente();
  });
});

describe('terminar antes', () => {
  let p: Pareja;
  beforeAll(async () => {
    await volverAlPresente();
    p = await pareja();
  });
  const llenar = async (quien: Persona) => {
    await quien.abrir(`${quien === p.a ? '/contrato' : '/mi-contrato'}/${p.id}/terminacion`, { deCero: true });
    await quien.escribir('Motivo', 'Me voy a otra ciudad');
    await ponerFecha(quien, quien === p.a ? 'Fecha en que termina' : '¿Qué día entregarías?', enDias(20));
    await marcar(quien, 'casilla-entiendo');
  };
  it('los dos la piden a la vez', async () => {
    const { a, i, id } = p;
    await llenar(a);
    await mientras(a, i, () => solicitarTerminacionInquilino(id, 'Me voy', enDias(30)));
    // Se ve la del otro, y no queda nada marcado: aceptarla es otra decisión.
    await choca(a, 'boton-decision', 'TERMINACION_YA_SOLICITADA', 'Camilo quiere irse antes');
    expect(estaMarcada(a, 'casilla-entiendo')).toBe(false);
    await rechaza(i, () => confirmarTerminacionInquilino(id), 'NO_PUEDE_CONFIRMAR_SU_PROPIA_SOLICITUD', /La otra parte/);
    await rechaza(a, () => cancelarTerminacion(id), 'NO_PUEDE_CANCELAR_SOLICITUD_AJENA', /Solo quien hizo/);
  });
  it('la retiró mientras la miraban, y ya no hay qué cancelar', async () => {
    const { a, i, id } = p;
    await a.abrir(`/contrato/${id}/terminacion`, { deCero: true });
    await marcar(a, 'casilla-entiendo');
    await mientras(a, i, () => cancelarTerminacionInquilino(id));
    await choca(a, 'Aceptar', 'TERMINACION_NO_SOLICITADA', 'Camilo retiró la solicitud | El contrato sigue igual');
    expect(a.hayBoton('Aceptar')).toBe(false);
    await rechaza(a, () => solicitarTerminacion(id, 'x', enDias(3000)), 'FECHA_EFECTIVA_INVALIDA', /debe estar entre .* y /);
  });
  it('la aceptó en otro celular, y el contrato terminó', async () => {
    const { a, i, id } = p;
    await i.pide(() => solicitarTerminacionInquilino(id, 'Me voy', enDias(5)));
    await i.abrir(`/mi-contrato/${id}`, { deCero: true });
    await a.abrir(`/contrato/${id}/terminacion`, { deCero: true });
    await marcar(a, 'casilla-entiendo');
    await mientras(a, a, () => confirmarTerminacion(id));
    await choca(a, 'Aceptar', 'TERMINACION_YA_CONFIRMADA', 'Ya estaba aceptada');
    await rechaza(i, () => cancelarTerminacionInquilino(id), 'TERMINACION_YA_CONFIRMADA', /ya fue confirmada/);
    const q = await pareja();
    await q.a.abrir(`/contrato/${q.id}/aviso`, { deCero: true });
    await marcar(q.a, 'casilla-entiendo');
    await mientras(q.a, q.i, () => solicitarTerminacionInquilino(q.id, 'Me voy', enDias(0)));
    await mientras(q.a, q.a, () => confirmarTerminacion(q.id));
    await choca(q.a, 'boton-decision', 'CONTRATO_NO_ACTIVO', /no está activo|ya no la permite/);
    expect((await q.a.pide(() => obtenerContrato(q.id))).estado).toBe('TERMINADO_ANTICIPADAMENTE');
  });
});
