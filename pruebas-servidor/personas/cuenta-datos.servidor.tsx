// Con la sesión abierta: la política de una cuenta vieja, el perfil con la foto de la cédula, los otros celulares, mis datos,
// las preferencias de avisos y cerrar la cuenta, en los dos roles.
import { completarRegistroInquilino, registrarArrendador, registrarInquilino, type RespuestaAutenticacion } from '../../src/api/auth';
import { cancelarProgramado, obtenerContrato } from '../../src/api/contratos';
import { obtenerVersionPolitica } from '../../src/api/cuenta';
import { obtenerPerfilInquilino } from '../../src/api/inquilino';
import { obtenerPerfil } from '../../src/api/perfil';
import { compartidos, elegir } from '../archivos';
import { arrendador, contrato, CONTRASENA, enDias, inquilino, pareja, type Pareja, Persona } from '../personas';
import { red } from '../red';
import { anotar, anotarTexto, contestar, desdeUnSoloSitio, marcar, sql, ver } from './comun';

const estado = (p: Persona) => p.controlador.obtener();
const texto = (b: Uint8Array) => new TextDecoder().decode(b);
/** El mismo dueño en otro celular. */
async function otroCelular(p: Persona) {
  const otro = new Persona(p.tipo, p.nombre, p.correo);
  await otro.entrar();
  return otro;
}

/** Una cuenta de antes de la política: el servidor todavía deja crearla sin decir nada de ella. */
async function sinPolitica(tipo: 'arrendador' | 'inquilino') {
  const correo = `vieja-${Date.now().toString(36)}@prueba.test`;
  const p = new Persona(tipo, 'Marta Ríos', correo);
  if (tipo === 'arrendador') {
    await p.entrarCon((await registrarArrendador({ nombre: p.nombre, correo, telefono: '3001234567', contrasena: CONTRASENA })) as RespuestaAutenticacion);
  } else {
    const c = await contrato(await arrendador());
    await p.entrarCon((await completarRegistroInquilino({ codigo: c.codigo_acceso!.codigo, correo, contrasena: CONTRASENA })) as RespuestaAutenticacion);
  }
  return p;
}
/** La bienvenida después de cerrarse la sesión, sin volver a abrir la app: el aviso sigue en la memoria. */
async function bienvenida(p: Persona) {
  p.controlador.arrancar = async () => undefined;
  await ver(p, '/');
  return p.dice();
}

describe.each(['arrendador', 'inquilino'] as const)('la cuenta de %s', (tipo) => {
  let p: Persona;
  const datos = tipo === 'arrendador' ? '/tus-datos' : '/mis-datos';
  const inicio = tipo === 'arrendador' ? '/panel' : '/mi-panel';

  it('una cuenta vieja ve la política al entrar, y no aparece otra vez después de aceptarla', async () => {
    p = await sinPolitica(tipo);
    await ver(p, inicio, { deCero: true });
    expect(p.dice()).toContain('Cómo cuidamos tus datos');
    // Desde aquí también puede irse.
    await p.tocar('puerta-tus-datos');
    anotar(p, 'puerta, tus datos');
    await p.tocar('Volver');
    const clave = p.cliente.getQueryCache().getAll().find((q) => JSON.stringify(q.queryKey).includes('politica'))!.queryKey;
    p.cliente.setQueryData(clave, (v: object) => ({ ...v, version: '2020-01-01' }));
    await p.calma();
    await marcar(p, 'casilla-entiendo');
    await p.tocar('boton-decision');
    anotar(p, 'política vieja');
    expect(red.ultima('/politica/aceptar')?.respuesta).toMatchObject({ codigo: 'POLITICA_DESACTUALIZADA' });
    expect(p.dice()).toContain('La política cambió. Léela otra vez');
    await marcar(p, 'casilla-entiendo');
    red.cortarDespues('/politica/aceptar');
    await p.tocar('boton-decision');
    anotar(p, 'aceptar cortado');
    if (p.dice().includes('Cómo cuidamos')) {
      await p.tocar('boton-decision').catch((e) => anotar(p, String(e).slice(0, 80)));
      anotar(p, 'aceptar otra vez');
    }
    expect(p.dice()).not.toContain('Cómo cuidamos tus datos');
    await p.abrir(inicio, { deCero: true });
    expect(p.dice()).not.toContain('Cómo cuidamos tus datos');
  });

  it('cambia su perfil y su foto', async () => {
    const ruta = tipo === 'arrendador' ? '/perfil' : '/mi-perfil';
    await ver(p, ruta, { deCero: true });
    await p.escribir('Nombre completo', 'Marta Lucía Ríos');
    await p.tocar('Guardar cambios');
    anotar(p, 'solo el nombre');
    expect(p.dice()).toContain('Cambios guardados.');
    await p.escribir('Celular', '3015550000');
    red.cortarDespues('PATCH ');
    await p.tocar('Guardar cambios');
    anotar(p, 'cortado');
    await p.tocar('Guardar cambios');
    anotar(p, 'otra vez');
    await p.tocar('Poner foto');
    elegir('falsa.jpg');
    await p.tocar('Tomar foto').catch(async () => p.tocar('Cámara'));
    anotar(p, 'foto falsa');
    expect(p.dice()).toContain('Esa foto no es válida');
    await p.tocar('Cambiar foto');
    elegir('foto.png');
    await p.tocar('Tomar foto').catch(async () => p.tocar('Cámara'));
    anotar(p, 'foto buena');
    const url = await p.pide(async () =>
      tipo === 'arrendador' ? (await obtenerPerfil()).foto_cedula_nit_url : (await obtenerPerfilInquilino()).foto_cedula_url,
    );
    expect(url).toContain('http');
    if (tipo === 'arrendador') {
      await p.escribir('Cédula o NIT', '12');
      await p.tocar('Guardar cambios');
      anotar(p, 'cédula corta');
      await p.escribir('Cédula o NIT', '1.020.304.050');
      await p.escribir('Tu llave Bre-B (opcional)', 'con espacio');
      await p.tocar('Guardar cambios');
      expect(red.ultima('PATCH ')?.respuesta).toMatchObject({ codigo: 'LLAVE_BREB_INVALIDA' });
      expect(p.dice()).toContain('La llave Bre-B debe tener');
      await p.escribir('Tu llave Bre-B (opcional)', '3015550000');
      await p.tocar('Guardar cambios');
      anotar(p, 'llave');
    }
    await ver(p, tipo === 'arrendador' ? '/mas-arrendador' : '/mas', { deCero: true });
    expect(p.dice()).toContain('Marta Lucía Ríos');
  });

  it('escoge qué avisos', async () => {
    const ruta = tipo === 'arrendador' ? '/avisos-celular' : '/mis-avisos';
    const otros = tipo === 'arrendador' ? ['URGENTE', 'VENCIMIENTOS'] : ['ARREGLOS', 'CONTRATO'];
    await ver(p, ruta, { deCero: true });
    await marcar(p, 'aviso-PAGOS');
    expect(red.ultima('PATCH /avisos')?.estado).toBe(200);
    red.cortarDespues('PATCH /avisos');
    await marcar(p, `aviso-${otros[0]}`);
    anotar(p, 'cortado');
    red.cortarAntes('PATCH /avisos');
    await marcar(p, `aviso-${otros[1]}`);
    anotar(p, 'no llegó');
    await p.abrir(ruta, { deCero: true });
    const quedaron = (red.ultima('GET /avisos')?.respuesta as { preferencias: { grupo: string; activo: boolean }[] }).preferencias;
    expect(quedaron.filter((x) => !x.activo).map((x) => x.grupo).sort()).toEqual(['PAGOS', otros[0]].sort());
  });

  it('baja sus datos, sin contraseñas ni rutas del almacén', async () => {
    await ver(p, datos, { deCero: true });
    await p.tocar('descargar-mis-datos');
    const bajado = compartidos.at(-1)!;
    expect(bajado.nombre).toBe('mis-datos-rentcheck.json');
    expect(texto(bajado.contenido)).toContain(p.correo);
    expect(texto(bajado.contenido)).not.toMatch(/contrasena_hash|\$2b\$/);
    await desdeUnSoloSitio(async () => {
      for (let n = 0; n < 6; n += 1) await p.tocar('descargar-mis-datos');
    });
    anotar(p, 'muchas veces');
    expect(p.dice()).toContain('Espera un momento');
    red.apagar();
    await p.tocar('descargar-mis-datos');
    anotar(p, 'apagado');
  });

  it('sale de los otros celulares: el otro queda afuera con un mensaje y este sigue', async () => {
    const otro = await otroCelular(p);
    await ver(otro, inicio, { deCero: true });
    // El servidor compara en segundos.
    await new Promise((r) => setTimeout(r, 1100));
    await p.abrir(datos, { deCero: true });
    await p.tocar('cerrar-otras-sesiones');
    await contestar(p, 'Salir de los otros');
    anotar(p, 'salió de los otros');
    expect(p.dice()).toContain('Tu sesión solo sigue abierta aquí');
    await p.abrir(inicio, { deCero: true });
    expect(estado(p).estado).toBe(tipo);
    await otro.abrir(inicio, { deCero: true }).catch(() => undefined);
    expect(estado(otro)).toMatchObject({ estado: 'anonimo', aviso: 'SESION_VENCIDA' });
    expect(await bienvenida(otro)).toContain('Tu sesión venció. Inicia sesión de nuevo.');
    // Con la respuesta perdida: ¿sigue adentro?
    await p.abrir(datos, { deCero: true });
    await new Promise((r) => setTimeout(r, 1100));
    red.cortarDespues('/cerrar-sesiones');
    await p.tocar('cerrar-otras-sesiones');
    await contestar(p, 'Salir de los otros');
    anotar(p, 'salir de los otros, cortado');
    if (estado(p).estado === 'anonimo') {
      anotarTexto('quedó afuera', JSON.stringify(estado(p)));
      await p.entrar();
    }
  });
});

describe('cerrar la cuenta', () => {
  it('quien vive ahí, con contrato: contraseña mala, muchas malas, y después de verdad', async () => {
    const { a, i, id } = await pareja();
    await i.abrir('/mis-datos', { deCero: true });
    await marcar(i, 'casilla-entiendo');
    await i.escribir('Tu contraseña', 'nolaes123');
    await i.tocar('boton-decision');
    anotar(i, 'mala');
    expect(i.dice()).toContain('Esa no es tu contraseña');
    expect(i.valorDe('Tu contraseña')).toBe('');
    for (let n = 0; n < 5; n += 1) {
      await i.escribir('Tu contraseña', 'nolaes123');
      await i.tocar('boton-decision');
    }
    anotar(i, 'muchas malas');
    expect(red.ultima('/baja')?.respuesta).toMatchObject({ codigo: 'DEMASIADOS_INTENTOS' });
    expect(i.dice()).toContain('La contraseña no coincidió varias veces. Espera 15 minutos');
    sql(`delete from "IntentoCodigo" where origen like 'baja:%'`);
    red.cortarAntes('/baja');
    await i.escribir('Tu contraseña', CONTRASENA);
    await i.tocar('boton-decision');
    anotar(i, 'no llegó');
    expect(estado(i).estado).toBe('inquilino');
    expect(i.valorDe('Tu contraseña')).toBe(CONTRASENA);
    await i.tocar('boton-decision');
    expect(estado(i)).toMatchObject({ estado: 'anonimo', aviso: 'CUENTA_CERRADA' });
    expect(await bienvenida(i)).toContain('Tu cuenta quedó cerrada');
    // Quien arrienda lo sabe y su contrato conserva el nombre.
    await ver(a, '/alertas-arrendador', { deCero: true });
    await ver(a, `/contrato/${id}`);
    await ver(a, '/panel', { deCero: true });
    expect((await a.pide(() => obtenerContrato(id))).inquilino.nombre).toBe('Camilo Peña');
  });

  it('con la respuesta perdida, la app no dice que venció la sesión: dice que quedó cerrada', async () => {
    const i = await inquilino();
    await i.abrir('/mis-datos', { deCero: true });
    await marcar(i, 'casilla-entiendo');
    await i.escribir('Tu contraseña', CONTRASENA);
    red.cortarDespues('/baja');
    await i.tocar('boton-decision');
    await i.calma();
    expect(estado(i)).toMatchObject({ estado: 'anonimo', aviso: 'CUENTA_CERRADA' });
  });

  it('quien creó su cuenta sin código no tiene celular y cambia solo su nombre', async () => {
    const correo = `sincel-${Date.now().toString(36)}@prueba.test`;
    const i = new Persona('inquilino', 'Laura Gil', correo);
    const { version } = await obtenerVersionPolitica();
    await i.entrarCon((await registrarInquilino({ nombre: i.nombre, correo, contrasena: CONTRASENA, acepta_politica: true, politica_version: version })) as RespuestaAutenticacion);
    await i.abrir('/mi-perfil', { deCero: true });
    await i.escribir('Nombre completo', 'Laura Inés Gil');
    await i.tocar('Guardar cambios');
    expect(i.dice()).toContain('Cambios guardados.');
  });

  it('quien arrienda con contratos no puede y ve cuáles; sin contratos, sí', async () => {
    const p: Pareja = await pareja();
    const { a } = p;
    const futuro = await contrato(a, { fecha_inicio: enDias(20), fecha_fin: enDias(380) });
    await a.abrir('/tus-datos', { deCero: true });
    await marcar(a, 'casilla-entiendo');
    await a.escribir('Tu contraseña', CONTRASENA);
    await a.tocar('boton-decision');
    anotar(a, 'con contratos');
    expect(red.ultima('/baja')?.respuesta).toMatchObject({ codigo: 'TIENE_CONTRATOS_VIGENTES' });
    expect(a.dice()).toContain('Por empezar');
    await a.tocar(`vigente-${futuro.id}`);
    await a.seguir();
    anotar(a, 'el que empieza después');
    const sola = await arrendador('Ana Luna');
    const c = await contrato(sola, { fecha_inicio: enDias(20), fecha_fin: enDias(380) });
    await sola.pide(() => cancelarProgramado(c.id));
    await sola.abrir('/tus-datos', { deCero: true });
    await marcar(sola, 'casilla-entiendo');
    await sola.escribir('Tu contraseña', CONTRASENA);
    await sola.tocar('boton-decision');
    expect(estado(sola)).toMatchObject({ estado: 'anonimo', aviso: 'CUENTA_CERRADA' });
    // El correo quedó libre y la cuenta vieja no revive.
    await sola.abrir('/login-arrendador');
    await sola.escribir('Correo', sola.correo);
    await sola.escribir('Contraseña', CONTRASENA);
    await sola.tocar('Entrar');
    expect(sola.dice()).toContain('Credenciales inválidas');
  });
});
