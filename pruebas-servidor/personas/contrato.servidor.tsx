// Un contrato de principio a fin por las pantallas: hacerlo, corregirlo, vincularlo, prorrogar, subir el arriendo, avisar que
// no sigue y terminarlo entre los dos.
import { listarContratos, obtenerContrato } from '../../src/api/contratos';
import { activar, arrendador, enDias, lugar, type Pareja, pareja, type Persona } from '../personas';
import { red } from '../red';
import { pasar } from '../telefono';
import { anotar, contestar, marcar, ponerFecha, ponerIpc, preguntas, ver } from './comun';

let a: Persona;
let unidadId: string;
let inmuebleId: string;
let id: string;
let i: Persona;
beforeAll(async () => {
  a = await arrendador();
  const l = await lugar(a);
  unidadId = l.unidad.id;
  inmuebleId = l.inmueble.id;
});

it('hace el contrato por sus pasos', async () => {
  await ver(a, `/inmueble/${inmuebleId}/unidad/${unidadId}`, { deCero: true });
  await ver(a, '/contrato/nuevo', { deCero: true });
  const seguir = async (que: string) => {
    await a.tocar('Siguiente').catch(async (e) => anotar(a, String(e).slice(0, 90)));
    anotar(a, que);
  };
  await a.tocar('Unidad principal');
  anotar(a, 'paso 2');
  await seguir('paso 2 con errores');
  await a.escribir('Nombre completo', 'Camilo Peña');
  // Una cédula nueva: con la de otra corrida, esa persona ya tendría cuenta.
  await a.escribir('Cédula', `10${Date.now()}`.slice(0, 10));
  await a.escribir('Celular', '3109876543');
  await seguir('paso 3');
  await a.escribir('Arriendo mensual en pesos', '1000000');
  await seguir('paso 4');
  await marcar(a, '5');
  await seguir('paso 5');
  await marcar(a, 'Transferencia');
  await a.escribir('Banco, tipo y número, o llave', 'Bancolombia ahorros 000');
  await seguir('paso 6');
  await seguir('paso 7');
  await marcar(a, 'Se aceptan mascotas');
  await a.tocar('Ver el contrato completo');
  anotar(a, 'revisar');
  red.cortarDespues('POST /contratos');
  await a.tocar('Crear contrato');
  // No quedó en duda: lo encontró en la lista y siguió a la pantalla de listo.
  expect(a.salto).toMatchObject({ como: 'replace', a: { pathname: '/contrato/[id]/creado' } });
});

it('si se perdió la respuesta, no quedan dos', async () => {
  const lista = await a.pide(listarContratos);
  expect(lista).toHaveLength(1);
  id = lista[0].id;
  await ver(a, `/contrato/${id}/creado`, { deCero: true });
  await ver(a, `/contrato/${id}`);
  await ver(a, `/contrato/${id}/cambiar`);
  await ver(a, `/contrato/${id}/acceso`);
  await ver(a, `/contrato/${id}/papeles`);
  await ver(a, `/contrato/${id}/documentos`);
});

it('corrige la persona y el arriendo', async () => {
  await ver(a, `/contrato/${id}/corregir`, { deCero: true });
  await a.cambiar('Nombre');
  await a.escribir('Nombre', 'Camila Peña');
  await a.cambiar('Cada mes');
  await a.escribir('Cada mes', '1100000');
  red.cortarDespues(/PATCH .*inquilino/);
  await a.tocar('Guardar');
  anotar(a, 'corregido cortado');
  if (a.hayBoton('Guardar')) await a.tocar('Guardar');
  anotar(a, 'corregido');
  const c = await a.pide(() => obtenerContrato(id));
  expect([c.inquilino.nombre, c.canon_centavos]).toEqual(['Camila Peña', 110_000_000]);
});

it('quien vive ahí entra con el código, y desde ahí ya no se corrige', async () => {
  const c = await a.pide(() => obtenerContrato(id));
  i = await activar(c.codigo_acceso!.codigo, 'Camila Peña');
  await ver(i, '/mi-panel', { deCero: true });
  await ver(i, `/mi-contrato/${id}`);
  await ver(i, `/mi-contrato/${id}/leer`);
  // La pantalla de corregir quedó abierta de antes.
  await a.abrir(`/contrato/${id}/corregir`);
  await a.cambiar('Cada mes').catch((e) => anotar(a, String(e).slice(0, 99)));
  await ver(a, `/contrato/${id}/cambiar`, { deCero: true });
  await ver(a, `/contrato/${id}/corregir`);
  await ver(a, `/contrato/${id}/acceso`);
});

describe('prórroga, aumento, aviso y terminación', () => {
  let p: Pareja;
  beforeAll(async () => {
    p = await pareja({ fecha_inicio: enDias(-370), fecha_fin: enDias(60) });
  });
  it('alarga el contrato', async () => {
    await ver(p.a, `/contrato/${p.id}`, { deCero: true });
    await ver(p.a, `/contrato/${p.id}/cambiar`);
    await ver(p.a, `/contrato/${p.id}/prorroga`);
    await p.a.tocar('boton-decision').catch((e) => anotar(p.a, String(e).slice(0, 99)));
    await marcar(p.a, 'casilla-entiendo').catch((e) => anotar(p.a, String(e).slice(0, 99)));
    red.cortarDespues(/prorro/);
    await p.a.tocar('boton-decision').catch((e) => anotar(p.a, String(e).slice(0, 99)));
    anotar(p.a, 'alargado cortado');
  });
  it('sube el arriendo hasta el IPC, y una vez basta', async () => {
    ponerIpc();
    await ver(p.a, `/contrato/${p.id}/incremento`, { deCero: true });
    await marcar(p.a, 'Otro porcentaje');
    await p.a.escribir('Porcentaje', '9');
    await pasar(900);
    await p.a.calma();
    anotar(p.a, 'más que el IPC');
    await p.a.escribir('Porcentaje', '3');
    await pasar(900);
    await p.a.calma();
    anotar(p.a, 'tres por ciento');
    await marcar(p.a, 'casilla-entiendo');
    red.cortarDespues(/POST .*incremento/);
    await p.a.tocar('boton-decision');
    anotar(p.a, 'subir');
    if (preguntas.length > 0) await contestar(p.a, preguntas.at(-1)!.botones.at(-1)!.text!);
    if (p.a.hayBoton('Aplicar')) await p.a.tocar('Aplicar');
    anotar(p.a, 'subido');
    const c = await p.a.pide(() => obtenerContrato(p.id));
    expect(c.canon_centavos).toBe(103_000_000);
    await ver(p.a, `/contrato/${p.id}/incremento`, { deCero: true });
    await ver(p.i, '/mi-panel', { deCero: true });
  });
  it('los dos avisan que no sigue, y lo cancela quien lo dio', async () => {
    await ver(p.i, `/mi-contrato/${p.id}/irme`, { deCero: true });
    await ver(p.i, `/mi-contrato/${p.id}/aviso`);
    await marcar(p.i, 'casilla-entiendo').catch((e) => anotar(p.i, String(e).slice(0, 99)));
    await p.i.tocar('boton-decision').catch((e) => anotar(p.i, String(e).slice(0, 99)));
    anotar(p.i, 'aviso dado');
    await ver(p.i, `/mi-contrato/${p.id}`);
    await ver(p.i, `/mi-contrato/${p.id}/irme`);
    await ver(p.a, `/contrato/${p.id}/cambiar`, { deCero: true });
    await ver(p.a, `/contrato/${p.id}/como-termina`);
    await ver(p.a, `/contrato/${p.id}/aviso`);
  });
  it('quien vive ahí cancela el aviso; lo da quien arrienda y también lo cancela', async () => {
    await p.i.abrir(`/mi-contrato/${p.id}/irme`, { deCero: true });
    await p.i.tocar('Cancelar mi aviso');
    anotar(p.i, 'cancelar aviso');
    if (preguntas.length > 0) await contestar(p.i, preguntas.at(-1)!.botones.at(-1)!.text!);
    anotar(p.i, 'aviso cancelado');
    await ver(p.a, `/contrato/${p.id}/aviso`, { deCero: true });
    await marcar(p.a, 'casilla-entiendo');
    red.cortarDespues(/POST .*aviso/);
    await p.a.tocar('boton-decision');
    anotar(p.a, 'aviso de quien arrienda');
    await ver(p.i, `/mi-contrato/${p.id}`, { deCero: true });
    await ver(p.a, `/contrato/${p.id}/cambiar`, { deCero: true });
    await p.a.tocar('cancelar-aviso');
    if (preguntas.length > 0) await contestar(p.a, preguntas.at(-1)!.botones.at(-1)!.text!);
    anotar(p.a, 'canceló el aviso');
  });
  it('quien vive ahí pide irse, lo cancela, lo pide otra vez y quien arrienda acepta', async () => {
    const pedir = async () => {
      await p.i.abrir(`/mi-contrato/${p.id}/terminacion`, { deCero: true });
      await p.i.escribir('Motivo', 'Me voy a otra ciudad');
      await ponerFecha(p.i, '¿Qué día entregarías?', enDias(20));
      await marcar(p.i, 'casilla-entiendo');
    };
    await pedir();
    red.cortarDespues(/POST .*terminacion/);
    await p.i.tocar('boton-decision');
    anotar(p.i, 'pidió irse');
    await ver(p.i, `/mi-contrato/${p.id}`, { deCero: true });
    await ver(p.i, `/mi-contrato/${p.id}/terminacion`);
    await ver(p.a, '/panel', { deCero: true });
    await ver(p.a, `/contrato/${p.id}`);
    await p.i.abrir(`/mi-contrato/${p.id}`, { deCero: true });
    await p.i.tocar('Cancelar mi solicitud');
    if (preguntas.length > 0) await contestar(p.i, preguntas.at(-1)!.botones.at(-1)!.text!);
    anotar(p.i, 'canceló');
    // Quien arrienda la tenía abierta y ya no está.
    await pedir();
    await p.i.tocar('boton-decision');
    await p.a.abrir(`/contrato/${p.id}/terminacion`, { deCero: true });
    anotar(p.a, 'solicitud');
    await marcar(p.a, 'casilla-entiendo').catch((e) => anotar(p.a, String(e).slice(0, 99)));
    await p.a.tocar('Aceptar');
    anotar(p.a, 'aceptó');
    // Hasta cuándo va es el día que acordaron, en las dos cuentas.
    await ver(p.a, `/contrato/${p.id}`, { deCero: true });
    expect(p.a.dice()).toContain('Hasta enero de 2027');
    await ver(p.a, `/contrato/${p.id}/cambiar`);
    await ver(p.i, '/mi-panel', { deCero: true });
    await ver(p.i, `/mi-contrato/${p.id}`);
    expect(p.i.dice()).toContain('Hasta enero de 2027');
    await ver(p.i, `/mi-contrato/${p.id}/irme`);
  });
});
