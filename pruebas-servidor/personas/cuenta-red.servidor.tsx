// Entrar y crear la cuenta con el servidor lento, apagado o cayéndose a mitad de un envío.
import { arrendador, contrato, CONTRASENA, Persona } from '../personas';
import { red } from '../red';
import { act } from 'react-test-renderer';
import { pasar } from '../telefono';
import { anotar, marcar, vuelveLaSenal } from './comun';

const corrida = Date.now().toString(36);
let n = 0;
const alguien = (tipo: 'arrendador' | 'inquilino', nombre = 'Marta Ríos') =>
  new Persona(tipo, nombre, `r${tipo[0]}-${corrida}-${(n += 1)}@prueba.test`);
const estado = (p: Persona) => p.controlador.obtener().estado;

async function registroLleno(tipo: 'arrendador' | 'inquilino') {
  const p = alguien(tipo);
  await p.abrir(`/registro-${tipo}`, { deCero: true });
  await p.escribir('Tu nombre completo', p.nombre);
  await p.escribir('Correo', p.correo);
  if (p.hayCampo('Celular')) await p.escribir('Celular', '3001234567');
  await p.escribir('Contraseña', CONTRASENA);
  await marcar(p, 'casilla-politica');
  return p;
}
async function conCodigo() {
  const c = await contrato(await arrendador());
  const p = alguien('inquilino', 'Camilo Peña');
  await p.abrir('/activar', { deCero: true });
  await p.escribir('Código que te dio tu arrendador', c.codigo_acceso!.codigo);
  await p.tocar('Ver mi contrato');
  await p.escribir('Correo', p.correo);
  await p.escribir('Contraseña', CONTRASENA);
  await p.escribir('Repite la contraseña', CONTRASENA);
  await marcar(p, 'casilla-politica');
  return p;
}
const formas = { arrendador: () => registroLleno('arrendador'), inquilino: () => registroLleno('inquilino'), 'inquilino con código': conCodigo };

describe.each(Object.keys(formas) as (keyof typeof formas)[])('crear la cuenta de %s', (cual) => {
  const rol = cual === 'arrendador' ? 'arrendador' : 'inquilino';
  it('la cuenta quedó pero la respuesta se perdió: al tocar otra vez, entra', async () => {
    const p = await formas[cual]();
    red.cortarDespues(/registro$/);
    await p.tocar('Crear mi cuenta');
    anotar(p, `${cual} cortada`);
    expect(estado(p)).toBe('anonimo');
    await vuelveLaSenal(p);
    await p.tocar('Crear mi cuenta');
    anotar(p, `${cual} otra vez`);
    expect(estado(p)).toBe(rol);
  });
  it('apagado: lo dice, conserva lo escrito y después sirve', async () => {
    const p = await formas[cual]();
    red.apagar();
    await p.tocar('Crear mi cuenta');
    anotar(p, `${cual} apagada`);
    expect(p.valorDe('Correo')).toBe(p.correo);
    expect(p.valorDe('Contraseña')).toBe(CONTRASENA);
    await vuelveLaSenal(p);
    await p.tocar('Crear mi cuenta');
    expect(estado(p)).toBe(rol);
  });
  it('lento (8 s): dice que va, y dos toques son una cuenta', async () => {
    const p = await formas[cual]();
    red.olvidar();
    red.lenta(8000);
    const boton = p.raiz!.root.findAll((x) => x.props.titulo === 'Crear mi cuenta' && typeof x.props.onPress === 'function')[0];
    await act(async () => {
      boton.props.onPress();
      boton.props.onPress();
    });
    await pasar(4500);
    anotar(p, `${cual} lenta`);
    expect(p.dice()).toContain('Creando cuenta…');
    await p.calma();
    expect(estado(p)).toBe(rol);
    expect(red.lineas().filter((l) => /registro$/.test(l))).toHaveLength(1);
  });
});

describe('entrar', () => {
  it('cortado, apagado y lento', async () => {
    const a = await arrendador();
    const p = new Persona('arrendador', a.nombre, a.correo);
    await p.abrir('/login-arrendador', { deCero: true });
    await p.escribir('Correo', p.correo);
    await p.escribir('Contraseña', CONTRASENA);
    red.apagar();
    await p.tocar('Entrar');
    anotar(p, 'entrar apagado');
    expect(p.dice()).toContain('No hay conexión');
    await vuelveLaSenal(p);
    red.cortarDespues('/login');
    await p.tocar('Entrar');
    anotar(p, 'entrar cortado');
    await vuelveLaSenal(p);
    red.lenta(8000);
    await act(async () => void p.raiz!.root.findAll((x) => x.props.titulo === 'Entrar' && x.props.onPress)[0].props.onPress());
    await pasar(5000);
    anotar(p, 'entrar lento');
    expect(p.dice()).toContain('Entrando…');
    await p.calma();
    expect(estado(p)).toBe('arrendador');
  });
  it('abrir el registro de quien vive ahí sin conexión: se puede reintentar', async () => {
    const p = alguien('inquilino');
    red.apagar();
    await p.abrir('/registro-inquilino', { deCero: true, calma: false });
    await pasar(200);
    anotar(p, 'registro sin conexión');
    await vuelveLaSenal(p);
    if (p.hayBoton('Reintentar')) await p.tocar('Reintentar');
    expect(p.hayBoton('Crear mi cuenta')).toBe(true);
  });
});
