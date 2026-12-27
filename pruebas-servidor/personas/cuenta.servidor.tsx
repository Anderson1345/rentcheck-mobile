// Entrar, crear la cuenta y la política, en los dos roles, por las pantallas. El correo está apagado en el servidor local: lo
// que lo necesita se prueba hasta donde llega.
import { completarRegistroInquilino } from '../../src/api/auth';
import { crearContrato } from '../../src/api/contratos';
import { obtenerVersionPolitica } from '../../src/api/cuenta';
import { activar, arrendador, contrato, CONTRASENA, enDias, lugar, Persona } from '../personas';
import { red } from '../red';
import { anotar, desdeUnSoloSitio, marcar, sql, ver } from './comun';

const corrida = Date.now().toString(36);
let n = 0;
const alguien = (tipo: 'arrendador' | 'inquilino', nombre = 'Marta Ríos') =>
  new Persona(tipo, nombre, `c${tipo[0]}-${corrida}-${(n += 1)}@prueba.test`);
const estado = (p: Persona) => p.controlador.obtener().estado;

const segundo = (unidad_id: string) => ({
  unidad_id,
  tipo_plantilla: 'VIVIENDA_URBANA_LEY_820' as const,
  canon_centavos: 100_000_000,
  dia_pago: 5,
  forma_pago: 'Transferencia',
  datos_recaudo: 'Cuenta 000',
  fecha_inicio: enDias(-10),
  fecha_fin: enDias(300),
});

async function llenarRegistro(p: Persona, contrasena = CONTRASENA) {
  await p.escribir('Tu nombre completo', p.nombre);
  await p.escribir('Correo', p.correo);
  if (p.hayCampo('Celular')) await p.escribir('Celular', '3001234567');
  await p.escribir('Contraseña', contrasena);
}

describe('crear la cuenta', () => {
  it('quien arrienda: sin aceptar no se crea, con la política sí, y el correo repetido no dice que existe', async () => {
    const a = alguien('arrendador');
    await ver(a, '/', { deCero: true });
    await a.tocar('entrada-arrendador');
    await a.seguir();
    anotar(a, 'registro');
    await a.tocar('Crear mi cuenta');
    anotar(a, 'vacío');
    await llenarRegistro(a, 'corta');
    await a.tocar('Crear mi cuenta');
    anotar(a, 'contraseña corta');
    await a.escribir('Contraseña', CONTRASENA);
    await a.tocar('Crear mi cuenta');
    expect(red.ultima('/registro')).toBeUndefined();
    expect(a.dice()).toContain('hace falta que aceptes la política');
    await marcar(a, 'casilla-politica');
    await a.tocar('Crear mi cuenta');
    expect(estado(a)).toBe('arrendador');
    await ver(a, '/panel', { deCero: true });
    expect(a.dice()).not.toContain('Cómo cuidamos tus datos');
    const otra = new Persona('arrendador', 'Otra Persona', a.correo);
    await otra.abrir('/registro-arrendador', { deCero: true });
    await llenarRegistro(otra);
    await marcar(otra, 'casilla-politica');
    await otra.tocar('Crear mi cuenta');
    anotar(otra, 'correo repetido');
    expect(otra.dice()).toContain('Si ya tienes una cuenta, inicia sesión');
    expect(otra.valorDe('Correo')).toBe(a.correo);
  });

  it('quien vive en arriendo, sin código: entra y ve qué puede hacer', async () => {
    const i = alguien('inquilino', 'Camilo Peña');
    await i.abrir('/', { deCero: true });
    await i.tocar('entrada-inquilino');
    anotar(i, 'hoja');
    await i.tocar('no-tengo-codigo');
    await i.seguir();
    anotar(i, 'registro inquilino');
    await llenarRegistro(i);
    await marcar(i, 'casilla-politica');
    await i.tocar('Crear mi cuenta');
    expect(estado(i)).toBe('inquilino');
    for (const r of ['/mi-panel', '/pagos', '/solicitudes', '/mas', '/mis-contratos', '/alertas', '/mi-perfil', '/mis-datos']) {
      await ver(i, r, { deCero: true });
      expect(i.dice()).not.toMatch(/inesperado|undefined|No encontrado/);
    }
  });

  it('si la política cambió mientras la leía, se vuelve a preguntar y sale', async () => {
    const cual = { '/registro-arrendador': 'arrendador', '/registro-inquilino': 'inquilino' } as const;
    for (const ruta of Object.keys(cual) as (keyof typeof cual)[]) {
      const p = alguien(cual[ruta]);
      await p.abrir(ruta, { deCero: true });
      await llenarRegistro(p);
      await marcar(p, 'casilla-politica');
      // Lo que tiene en la pantalla es de una versión anterior.
      p.cliente.setQueryData(p.cliente.getQueryCache().getAll().find((q) => JSON.stringify(q.queryKey).includes('politica'))!.queryKey, (v: object) => ({ ...v, version: '2020-01-01' }));
      await p.calma();
      await p.tocar('Crear mi cuenta');
      anotar(p, 'política vieja');
      expect(red.ultima('/registro')?.respuesta).toMatchObject({ codigo: 'POLITICA_DESACTUALIZADA' });
      expect(p.dice()).toContain('La política cambió. Léela otra vez antes de aceptarla.');
      expect(p.valorDe('Tu nombre completo')).toBe(p.nombre);
      await p.tocar('Crear mi cuenta');
      expect(p.dice()).toContain('hace falta que aceptes');
      await marcar(p, 'casilla-politica');
      await p.tocar('Crear mi cuenta');
      expect(estado(p)).toBe(cual[ruta]);
    }
  });
});

describe('entrar', () => {
  let a: Persona;
  beforeAll(async () => {
    a = await arrendador();
  });
  it('contraseña mala, rol equivocado y muchos intentos', async () => {
    const p = new Persona('arrendador', a.nombre, a.correo);
    await p.abrir('/login-arrendador', { deCero: true });
    anotar(p, 'entrar');
    await p.tocar('Entrar');
    anotar(p, 'vacío');
    await p.escribir('Correo', `  ${a.correo.toUpperCase()} `);
    await p.escribir('Contraseña', 'otraclave1');
    await p.tocar('Entrar');
    expect(p.dice()).toContain('Credenciales inválidas');
    expect(estado(p)).toBe('anonimo');
    // Con el rol que no es, tampoco, y lo dicho a un rol no se queda en el otro.
    await marcar(p, 'Inquilino');
    expect(p.dice()).not.toContain('Credenciales inválidas');
    await p.escribir('Contraseña', CONTRASENA);
    await p.tocar('Entrar');
    expect(p.dice()).toContain('Credenciales inválidas');
    await desdeUnSoloSitio(async () => {
      for (let v = 0; v < 6; v += 1) await p.tocar('Entrar');
    });
    anotar(p, 'demasiadas');
    expect(red.ultima('/login')?.respuesta).toMatchObject({ codigo: 'DEMASIADAS_SOLICITUDES' });
    expect(p.dice()).toContain('Demasiados intentos seguidos. Espera un momento');
    await marcar(p, 'Arrendador');
    await p.tocar('Entrar');
    expect(estado(p)).toBe('arrendador');
  });

  it('olvidé mi contraseña no se ofrece sin correo, y sus pantallas lo dicen si se abren', async () => {
    const p = new Persona('arrendador', a.nombre, a.correo);
    await p.abrir('/login-arrendador', { deCero: true });
    expect(p.dice()).not.toContain('Olvidé mi contraseña');
    for (const r of ['/recuperar-contrasena?rol=arrendador', '/restablecer-contrasena?rol=arrendador', '/verifica-correo?rol=arrendador&reenviar=1']) {
      await ver(p, r, { deCero: true });
    }
    await p.abrir('/recuperar-contrasena?rol=arrendador', { deCero: true });
    await p.escribir('Correo', a.correo).catch((e) => anotar(p, String(e).slice(0, 200)));
    await p.tocar('Enviar código').catch((e) => anotar(p, String(e).slice(0, 200)));
    anotar(p, 'recuperar sin correo');
  });
});

describe('con el código', () => {
  let a: Persona;
  beforeAll(async () => {
    a = await arrendador();
  });
  it('código mal escrito, que no es, y el bueno crea la cuenta con su contrato', async () => {
    const c = await contrato(a);
    const i = alguien('inquilino', 'Camilo Peña');
    await ver(i, '/activar', { deCero: true });
    await i.escribir('Código que te dio tu arrendador', 'rc123');
    await i.tocar('Ver mi contrato');
    anotar(i, 'mal escrito');
    await i.escribir('Código que te dio tu arrendador', 'RC-ZZZZ-ZZZZ');
    await i.tocar('Ver mi contrato');
    anotar(i, 'no es');
    expect(i.dice()).toContain('Código de acceso no válido');
    await i.escribir('Código que te dio tu arrendador', c.codigo_acceso!.codigo.toLowerCase());
    await i.tocar('Ver mi contrato');
    anotar(i, 'crear cuenta');
    expect(i.dice()).toContain('Hola, Camilo');
    await i.escribir('Correo', i.correo);
    await i.escribir('Contraseña', CONTRASENA);
    await i.escribir('Repite la contraseña', 'otra12345');
    await marcar(i, 'casilla-politica');
    await i.tocar('Crear mi cuenta');
    anotar(i, 'no coinciden');
    await i.escribir('Repite la contraseña', CONTRASENA);
    await i.tocar('Crear mi cuenta');
    expect(estado(i)).toBe('inquilino');
    await ver(i, '/mi-panel', { deCero: true });
    expect(i.dice()).toContain('Marta');
    // El mismo código, desde otro celular.
    const otro = alguien('inquilino', 'Otra Persona');
    await otro.abrir(`/activar/${c.codigo_acceso!.codigo}`, { deCero: true });
    await otro.tocar('Ver mi contrato');
    anotar(otro, 'código usado');
    expect(otro.dice()).toContain('Código de acceso no válido');
    await ver(otro, '/activar/basura', { deCero: true });
  });

  it('cinco códigos que no son: espera 15 minutos', async () => {
    const i = alguien('inquilino');
    await i.abrir('/activar', { deCero: true });
    await i.escribir('Código que te dio tu arrendador', 'RC-ZZZZ-ZZZZ');
    // El servidor también para a la sexta en un minuto: el bloqueo se deja puesto como lo dejan los cinco fallidos.
    await desdeUnSoloSitio(async () => {
      await i.tocar('Ver mi contrato');
      sql(`update "IntentoCodigo" set fallidos = 5, bloqueado_hasta = (now() at time zone 'utc') + interval '15 minutes' where origen = (select origen from "IntentoCodigo" where origen like '11.%' order by actualizado_en desc limit 1)`);
      await i.tocar('Probar otro código');
    });
    anotar(i, 'bloqueado');
    expect(red.ultima('/validar-codigo')?.respuesta).toMatchObject({ codigo: 'DEMASIADOS_INTENTOS' });
    expect(i.dice()).toContain('Espera 15 minutos');
  });

  it('quien ya tiene cuenta entra y el contrato se agrega; el inicio lo dice', async () => {
    const uno = await contrato(a);
    const cedula = uno.inquilino.cedula!;
    const i = await activar(uno.codigo_acceso!.codigo);
    const otra = await lugar(a);
    const dos = await a.pide(() =>
      crearContrato({ ...segundo(otra.unidad.id), inquilino_nuevo: { nombre: 'Camilo Peña', cedula, telefono: '3109876543' } }),
    );
    const p = new Persona('inquilino', i.nombre, i.correo);
    await p.abrir('/activar', { deCero: true });
    await p.escribir('Código que te dio tu arrendador', dos.codigo_acceso!.codigo);
    await p.tocar('Ver mi contrato');
    anotar(p, 'ya tiene cuenta');
    expect(p.dice()).toContain('Ya tienes una cuenta');
    await p.tocar('Iniciar sesión');
    await p.seguir();
    anotar(p, 'entrar con código');
    expect(p.dice()).toContain(dos.codigo_acceso!.codigo);
    await p.escribir('Correo', p.correo);
    await p.escribir('Contraseña', CONTRASENA);
    await p.tocar('Entrar');
    expect(estado(p)).toBe('inquilino');
    await ver(p, '/mi-panel');
    await ver(p, '/mis-contratos', { deCero: true });
    expect(red.ultima('GET /inquilino/contratos')?.respuesta).toHaveLength(2);
  });

  it('creó su cuenta en otro celular mientras llenaba esta: se le manda a entrar, con el código guardado', async () => {
    const uno = await contrato(a);
    const otra = await lugar(a);
    const dos = await a.pide(() => crearContrato({ ...segundo(otra.unidad.id), inquilino_nuevo: { nombre: 'Camilo Peña', cedula: uno.inquilino.cedula!, telefono: '3109876543' } }));
    const p = alguien('inquilino', 'Camilo Peña');
    await p.abrir('/activar', { deCero: true });
    await p.escribir('Código que te dio tu arrendador', dos.codigo_acceso!.codigo);
    await p.tocar('Ver mi contrato');
    await p.escribir('Correo', p.correo);
    await p.escribir('Contraseña', CONTRASENA);
    await p.escribir('Repite la contraseña', CONTRASENA);
    await marcar(p, 'casilla-politica');
    const { version } = await obtenerVersionPolitica();
    await completarRegistroInquilino({ codigo: uno.codigo_acceso!.codigo, correo: `x${p.correo}`, contrasena: CONTRASENA, acepta_politica: true, politica_version: version });
    await p.tocar('Crear mi cuenta');
    anotar(p, 'requiere inicio');
    expect(red.ultima('/completar-registro')?.respuesta).toMatchObject({ codigo: 'REQUIERE_INICIO_SESION' });
    expect(p.dice()).toContain('Ya tienes una cuenta. Inicia sesión para agregar este contrato.');
    await p.tocar('Iniciar sesión');
    await p.seguir();
    expect(p.dice()).toContain(dos.codigo_acceso!.codigo);
  });

  it('agregar otro contrato con código, con la respuesta perdida, y uno que no es', async () => {
    const uno = await contrato(a);
    const i = alguien('inquilino', 'Camilo Peña');
    await i.abrir('/registro-inquilino', { deCero: true });
    await llenarRegistro(i);
    await marcar(i, 'casilla-politica');
    await i.tocar('Crear mi cuenta');
    await ver(i, '/agregar-contrato', { deCero: true });
    await i.escribir('Código de acceso', 'RC-ZZZZ-ZZZZ');
    await i.tocar('Agregar');
    anotar(i, 'no es');
    await i.escribir('Código de acceso', uno.codigo_acceso!.codigo);
    red.cortarDespues('/vincular');
    await i.tocar('Agregar');
    anotar(i, 'cortado');
    await i.tocar('Agregar').catch((e) => anotar(i, String(e)));
    anotar(i, 'agregado');
    expect(i.dice()).toContain('Contrato agregado');
  });
});
