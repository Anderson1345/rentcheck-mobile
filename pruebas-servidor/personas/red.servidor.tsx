// Lo que se envía en personas, lugares y papeles con el servidor lento (8 s), apagado y cayéndose a mitad: la app lo dice, no
// pierde lo escrito, no lo manda dos veces y el botón vuelve a servir. Y las pestañas, con el servidor lento y apagado.
import { listarSoportes } from '../../src/api/papeles';
import { listarDocumentos, obtenerContrato } from '../../src/api/contratos';
import { listarInmuebles, obtenerInmueble } from '../../src/api/inmuebles';
import { obtenerFicha } from '../../src/api/ficha';
import { crearSolicitud, obtenerSolicitud } from '../../src/api/mantenimiento';
import { compartidos, elegir } from '../archivos';
import { arrendador, clave, contrato, enDias, inquilino, lugar, pareja, type Pareja, type Persona, CONTRASENA } from '../personas';
import { red } from '../red';
import { pasar } from '../telefono';
import { anotar, hasta, marcar, ponerFecha, ponerIpc, tocarYa, vuelveLaSenal } from './comun';

interface Envio {
  quien: Persona;
  boton: string;
  /** Lo que no puede salir dos veces. */
  peticion: RegExp;
  /** Un campo que tiene que seguir escrito. */
  campo?: [string, string];
  /** Cuántos quedaron en el servidor. */
  quedaron: () => Promise<unknown>;
  esperado: unknown;
}
const boton = (e: Envio) => {
  const nodo = e.quien.raiz!.root.findAll((n) => (n.props.testID === e.boton || n.props.titulo === e.boton) && typeof n.props.onPress === 'function')[0];
  return nodo ? { ocupado: Boolean(nodo.props.cargando ?? nodo.props.enviando), apagado: Boolean(nodo.props.deshabilitado) } : null;
};

const preparar: Record<string, () => Promise<Envio>> = {
  'un inmueble': async () => {
    const a = await arrendador();
    await a.abrir('/inmueble/nuevo', { deCero: true });
    await marcar(a, 'clase-local');
    await a.escribir('Dirección', 'Calle 100 # 7-21');
    await a.escribir('Matrícula inmobiliaria', '50C-777');
    if (!a.hayCampo('Ciudad')) await a.cambiar('Ciudad');
    await a.escribir('Ciudad', 'Bogotá');
    return { quien: a, boton: 'Guardar', peticion: /POST \/inmuebles$/, campo: ['Dirección', 'Calle 100 # 7-21'], quedaron: async () => (await a.pide(listarInmuebles)).length, esperado: 1 };
  },
  'una unidad': async () => {
    const a = await arrendador();
    const { inmueble } = await lugar(a);
    await a.abrir(`/inmueble/${inmueble.id}/unidad/nueva`, { deCero: true });
    for (const [c, v] of [['¿Cómo la llamas?', 'Apto 201'], ['Arriendo que pides', '1200000'], ['Área en m²', '55'], ['Personas', '3'], ['Habitaciones', '2'], ['Baños', '1']]) await a.escribir(c, v);
    return { quien: a, boton: 'Guardar', peticion: /POST .*\/unidades$/, campo: ['¿Cómo la llamas?', 'Apto 201'], quedaron: async () => (await a.pide(() => obtenerInmueble(inmueble.id))).unidades.length, esperado: 2 };
  },
  'la ficha': async () => {
    const a = await arrendador();
    const { inmueble, unidad } = await lugar(a);
    await a.abrir(`/inmueble/${inmueble.id}/unidad/${unidad.id}/ficha`, { deCero: true });
    await a.escribir('Piso', '4');
    return { quien: a, boton: 'Guardar', peticion: /PATCH .*\/ficha$/, campo: ['Piso', '4'], quedaron: async () => (await a.pide(() => obtenerFicha(inmueble.id, unidad.id))).datos.piso, esperado: 4 };
  },
  'una corrección': async () => {
    const a = await arrendador();
    const c = await contrato(a);
    await a.abrir(`/contrato/${c.id}/corregir`, { deCero: true });
    await a.cambiar('Cada mes');
    await a.escribir('Cada mes', '1100000');
    return { quien: a, boton: 'Guardar', peticion: /PATCH \/contratos/, campo: ['Cada mes', '1.100.000'], quedaron: async () => (await a.pide(() => obtenerContrato(c.id))).canon_centavos, esperado: 110_000_000 };
  },
  'una prórroga': async () => {
    const p = await pareja({ fecha_inicio: enDias(-370), fecha_fin: enDias(60) });
    await p.a.abrir(`/contrato/${p.id}/prorroga`, { deCero: true });
    await marcar(p.a, 'casilla-entiendo');
    return { quien: p.a, boton: 'boton-decision', peticion: /POST .*prorrog/, quedaron: async () => (await p.a.pide(() => listarDocumentos(p.id))).length, esperado: 2 };
  },
  'un aumento': async () => {
    ponerIpc();
    const p = await pareja({ fecha_inicio: enDias(-370), fecha_fin: enDias(60) });
    await p.a.abrir(`/contrato/${p.id}/incremento`, { deCero: true });
    await marcar(p.a, 'casilla-entiendo');
    return { quien: p.a, boton: 'boton-decision', peticion: /POST .*incremento/, quedaron: async () => (await p.a.pide(() => obtenerContrato(p.id))).canon_centavos, esperado: 105_200_000 };
  },
  'el aviso de no seguir': async () => {
    const p = await pareja();
    await p.i.abrir(`/mi-contrato/${p.id}/aviso`, { deCero: true });
    await marcar(p.i, 'casilla-entiendo');
    return { quien: p.i, boton: 'boton-decision', peticion: /POST .*aviso/, quedaron: async () => (await p.a.pide(() => obtenerContrato(p.id))).aviso_no_renovacion?.estado, esperado: 'DADO' };
  },
  'pedir terminar antes': async () => {
    const p = await pareja();
    await p.i.abrir(`/mi-contrato/${p.id}/terminacion`, { deCero: true });
    await p.i.escribir('Motivo', 'Me voy a otra ciudad');
    await ponerFecha(p.i, '¿Qué día entregarías?', enDias(20));
    await marcar(p.i, 'casilla-entiendo');
    return { quien: p.i, boton: 'boton-decision', peticion: /POST .*terminacion/, campo: ['Motivo', 'Me voy a otra ciudad'], quedaron: async () => (await p.a.pide(() => obtenerContrato(p.id))).terminacion_anticipada?.estado, esperado: 'SOLICITADA' };
  },
  'una nota de un arreglo': async () => {
    const p = await pareja();
    const s = await p.i.pide(() => crearSolicitud({ unidadId: p.unidadId, descripcion: 'Gotea', urgencia: 'BAJO', adjunto: null, claveIdempotencia: clave() }));
    await p.i.abrir(`/solicitud/${s.id}/agregar`, { deCero: true });
    await p.i.escribir('¿Qué pasó?', 'Sigue goteando');
    return { quien: p.i, boton: 'Guardar', peticion: /POST .*seguimientos/, campo: ['¿Qué pasó?', 'Sigue goteando'], quedaron: async () => (await p.a.pide(() => obtenerSolicitud(s.id))).seguimientos!.filter((x) => x.texto === 'Sigue goteando').length, esperado: 1 };
  },
  'una carta': async () => {
    const p = await pareja();
    await p.i.abrir(`/mi-contrato/${p.id}/guardar-carta`, { deCero: true });
    elegir('papel.pdf');
    await p.i.tocar('Subir PDF');
    await marcar(p.i, 'Una carta');
    await p.i.escribir('¿Cómo se llama?', 'Carta del banco');
    await ponerFecha(p.i, '¿Qué fecha dice?', enDias(-3));
    return { quien: p.i, boton: 'Guardar', peticion: /POST .*soportes/, campo: ['¿Cómo se llama?', 'Carta del banco'], quedaron: async () => (await p.i.pide(() => listarSoportes('inquilino', p.id))).soportes.length, esperado: 1 };
  },
  'agregar un contrato': async () => {
    const c = await contrato(await arrendador());
    const i = await inquilino();
    await i.abrir('/agregar-contrato', { deCero: true });
    await i.escribir('Código de acceso', c.codigo_acceso!.codigo);
    return { quien: i, boton: 'Agregar', peticion: /POST .*vincular/, campo: ['Código de acceso', c.codigo_acceso!.codigo], quedaron: async () => ((await i.pide(async () => (await red.pedir(`http://127.0.0.1:3001/inquilino/contratos`, { headers: { Authorization: `Bearer ${i.controlador.obtenerToken()}` } })).json())) as unknown[]).length, esperado: 1 };
  },
};

const DE_CONEXION = /No hay conexión|No pudimos conectar|No sabemos si|No alcanzó|No se aplicó|No se creó/;
describe.each(Object.keys(preparar))('%s', (cual) => {
  it('apagado: lo dice, conserva lo escrito y cuando vuelve queda una sola vez', async () => {
    const e = await preparar[cual]();
    red.olvidar();
    red.apagar();
    await tocarYa(e.quien, e.boton);
    await pasar(300);
    anotar(e.quien, `${cual}, apagado`);
    if (e.campo && e.quien.hayCampo(e.campo[0])) expect(e.quien.valorDe(e.campo[0])).toBe(e.campo[1]);
    await vuelveLaSenal(e.quien);
    anotar(e.quien, `${cual}, vuelve`);
    expect(e.quien.dice()).toMatch(DE_CONEXION);
    if (e.campo) expect(e.quien.valorDe(e.campo[0])).toBe(e.campo[1]);
    expect(boton(e)).toEqual({ ocupado: false, apagado: false });
    await e.quien.tocar(e.boton);
    anotar(e.quien, `${cual}, hecho`);
    expect(e.quien.dice()).not.toMatch(DE_CONEXION);
    expect(await e.quedaron()).toEqual(e.esperado);
  }, 60_000);
  it('se cae después de guardarlo: queda una sola vez', async () => {
    const e = await preparar[cual]();
    red.cortarDespues(e.peticion);
    await e.quien.tocar(e.boton);
    await vuelveLaSenal(e.quien);
    anotar(e.quien, `${cual}, cortado`);
    // Si la app no lo resolvió sola, la persona toca otra vez.
    if (!e.quien.salto && boton(e) && DE_CONEXION.test(e.quien.dice())) await e.quien.tocar(e.boton);
    anotar(e.quien, `${cual}, cortado y otra vez`);
    expect(e.quien.dice()).not.toMatch(DE_CONEXION);
    expect(e.quien.dice()).not.toContain('no se pudo generar');
    expect(await e.quedaron()).toEqual(e.esperado);
  }, 60_000);
  it('lento, con dos toques: dice que va y se manda una vez', async () => {
    const e = await preparar[cual]();
    red.olvidar();
    red.lenta(8000);
    await tocarYa(e.quien, e.boton, 2);
    await pasar(1000);
    anotar(e.quien, `${cual}, lento`);
    expect(boton(e)?.ocupado).toBe(true);
    await hasta(e.quien, () => red.peticiones.some((x) => e.peticion.test(`${x.metodo} ${x.ruta}`) && x.estado !== null), 30_000);
    red.normal();
    await e.quien.calma();
    expect(red.lineas().filter((l) => e.peticion.test(l))).toHaveLength(1);
    expect(await e.quedaron()).toEqual(e.esperado);
  }, 90_000);
});

describe('las pestañas', () => {
  let p: Pareja;
  beforeAll(async () => {
    p = await pareja();
  });
  const PESTANAS = [['a', '/panel'], ['a', '/inmuebles'], ['a', '/pagos-arrendador'], ['a', '/contratos-arrendador'], ['a', '/mas-arrendador'], ['i', '/mi-panel'], ['i', '/pagos'], ['i', '/solicitudes'], ['i', '/mas']] as const;
  it.each(PESTANAS)('%s %s: lenta y apagada', async (cual, ruta) => {
    const quien = p[cual];
    red.lenta(8000);
    await quien.abrir(ruta, { deCero: true, calma: false });
    await pasar(4200);
    anotar(quien, `${ruta} lenta`);
    expect(quien.dice()).not.toMatch(/Aún no|No tienes|Todavía no|inesperado|Nadie te debe/);
    red.normal();
    await vuelveLaSenal(quien);
    red.apagar();
    await quien.abrir(ruta, { deCero: true, calma: false });
    await pasar(700);
    anotar(quien, `${ruta} apagada`);
    expect(quien.dice()).not.toMatch(/Aún no|No tienes|Todavía no|inesperado|Nadie te debe/);
    await vuelveLaSenal(quien);
    anotar(quien, `${ruta} vuelve`);
    expect(quien.dice()).not.toMatch(/No hay conexión|No pudimos/);
    // Con lo de antes en la memoria y sin señal: se ve lo de antes y se dice.
    red.apagar();
    await quien.abrir(ruta, { calma: false });
    await pasar(300);
    anotar(quien, `${ruta} con memoria`);
    await vuelveLaSenal(quien);
  }, 60_000);
});

it('sin señal un buen rato: la pestaña lo dice y vuelve sola', async () => {
  const { a } = await pareja();
  red.apagar();
  await a.abrir('/panel', { deCero: true, calma: false });
  await pasar(12_000);
  anotar(a, 'doce segundos sin señal');
  expect(a.dice()).toMatch(/internet|conect/i);
  red.normal();
  await hasta(a, () => a.dice().includes('Camilo te debe'), 40_000);
}, 90_000);

it('el expediente y cerrar la cuenta, sin señal', async () => {
  const p = await pareja();
  await p.i.abrir(`/mi-contrato/${p.id}/expediente`, { deCero: true });
  red.cortarAntes('/expediente/pdf');
  const antes = compartidos.length;
  await p.i.tocar('crear-expediente');
  await vuelveLaSenal(p.i);
  anotar(p.i, 'expediente cortado');
  expect(p.i.dice()).toContain('No alcanzó a bajar');
  expect(compartidos).toHaveLength(antes);
  await p.i.tocar('crear-expediente');
  await hasta(p.i, () => compartidos.length > antes);
  const i = await inquilino();
  await i.abrir('/mis-datos', { deCero: true });
  await marcar(i, 'casilla-entiendo');
  await i.escribir('Tu contraseña', CONTRASENA);
  red.lenta(8000);
  await tocarYa(i, 'boton-decision', 2);
  await pasar(1000);
  anotar(i, 'baja lenta');
  await hasta(i, () => i.controlador.obtener().estado === 'anonimo', 40_000);
  expect(i.controlador.obtener().aviso).toBe('CUENTA_CERRADA');
}, 90_000);
