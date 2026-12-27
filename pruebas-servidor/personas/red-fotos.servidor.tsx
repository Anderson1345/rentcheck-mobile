// Las fotos con mala red: sin señal se dice y se puede reintentar sin escogerla otra vez; si se perdió la respuesta, no queda
// dos veces; y con el servidor lento se dice que va y sube una. Y la invitación, cuya dirección se ve una sola vez.
import { enviarActa, listarActas, obtenerActa } from '../../src/api/entrega';
import { obtenerFicha } from '../../src/api/ficha';
import { obtenerInmueble } from '../../src/api/inmuebles';
import { listarFotosInventario, subirFotoInventario } from '../../src/api/inventario';
import { anotarDano, crearMiArriendo, listarDanos, listarFotosPropias, obtenerMiArriendo } from '../../src/api/miArriendo';
import { archivo, elegir } from '../archivos';
import { arrendador, clave, inquilino, lugar, mesHace, pareja, type Persona } from '../personas';
import { red } from '../red';
import { pasar } from '../telefono';
import { anotar, hasta, marcar, mensajes, tocarYa, vuelveLaSenal } from './comun';

interface Foto {
  quien: Persona;
  /** Escoge la foto y toca lo que la manda. `toque` es cómo se toca: por defecto, y se espera a que termine. */
  mandar: (toque?: (boton: string) => Promise<unknown>) => Promise<void>;
  peticion: RegExp;
  cuantas: () => Promise<number>;
}
const propio = async () => {
  const quien = await inquilino('Laura Gil');
  const { id } = await quien.pide(() =>
    crearMiArriendo({ lugar: 'La pieza', valor_centavos: 60_000_000, dia_pago: 1, desde: mesHace(3).slice(0, 7) }, clave()),
  );
  return { quien, id };
};

const preparar: Record<string, () => Promise<Foto>> = {
  'una de la entrega': async () => {
    const { a, id } = await pareja();
    await a.abrir(`/contrato/${id}/inventario`, { deCero: true });
    await marcar(a, 'Sala');
    return {
      quien: a,
      mandar: async (toque = (b) => a.tocar(b)) => {
        elegir('sala.jpg');
        await toque('Tomar foto');
      },
      peticion: /POST .*fotos-inventario/,
      cuantas: async () => (await a.pide(() => listarFotosInventario(id, 'ENTREGA'))).length,
    };
  },
  'una de la ficha': async () => {
    const a = await arrendador();
    const { inmueble, unidad } = await lugar(a);
    await a.abrir(`/inmueble/${inmueble.id}/unidad/${unidad.id}/fotos`, { deCero: true });
    await marcar(a, 'Sala');
    return {
      quien: a,
      mandar: async (toque = (b) => a.tocar(b)) => {
        elegir('sala.jpg');
        await toque('Tomar foto');
      },
      peticion: /POST .*\/fotos$/,
      cuantas: async () => (await a.pide(() => obtenerFicha(inmueble.id, unidad.id))).fotos.length,
    };
  },
  'la portada del inmueble': async () => {
    const a = await arrendador();
    const { inmueble } = await lugar(a);
    await a.abrir(`/inmueble/${inmueble.id}/editar`, { deCero: true });
    return {
      quien: a,
      mandar: async (toque = (b) => a.tocar(b)) => {
        elegir('sala.jpg');
        await toque('Poner foto');
        if (a.hayBoton('Tomar foto')) await toque('Tomar foto');
      },
      peticion: /POST .*(portada|foto)/,
      cuantas: async () => ((await a.pide(() => obtenerInmueble(inmueble.id))).foto_portada_url ? 1 : 0),
    };
  },
  'una de cómo recibió el lugar': async () => {
    const { quien, id } = await propio();
    await quien.abrir(`/mi-arriendo/${id}/fotos`, { deCero: true });
    await marcar(quien, 'Cocina');
    return {
      quien,
      mandar: async (toque = (b) => quien.tocar(b)) => {
        elegir('cocina.jpg');
        await toque('Tomar foto');
      },
      peticion: /POST .*\/fotos$/,
      cuantas: async () => (await quien.pide(() => listarFotosPropias(id))).length,
    };
  },
  'una de un daño': async () => {
    const { quien, id } = await propio();
    const dano = await quien.pide(() => anotarDano(id, { que_paso: 'Gotea' }, clave()));
    await quien.abrir(`/mi-arriendo/${id}/dano?danoId=${dano.id}`, { deCero: true });
    return {
      quien,
      mandar: async (toque = (b) => quien.tocar(b)) => {
        elegir('cocina.jpg');
        await toque('Tomar foto');
      },
      peticion: /POST .*\/fotos$/,
      cuantas: async () => (await quien.pide(() => listarDanos(id)))[0].fotos.length,
    };
  },
  'la suya al responder la entrega': async () => {
    const { a, i, id } = await pareja();
    await a.pide(async () => {
      await subirFotoInventario(id, archivo('sala.jpg'), 'ENTREGA', 'Sala');
      await enviarActa(id, 'ENTREGA');
    });
    const [acta] = await i.pide(() => listarActas('inquilino', id));
    const { fotos } = await i.pide(() => obtenerActa('inquilino', id, acta.id));
    await i.abrir(`/mi-contrato/${id}/acta?actaId=${acta.id}`, { deCero: true });
    await i.tocar(`anotar-${fotos[0].id}`);
    return {
      quien: i,
      mandar: async (toque = (b) => i.tocar(b)) => {
        elegir('bano.jpg');
        await toque('Tomar foto');
      },
      peticion: /POST .*\/fotos$/,
      cuantas: async () => (await i.pide(() => obtenerActa('inquilino', id, acta.id))).fotos_del_inquilino.length,
    };
  },
};

const LO_DICE = /Puede haberse subido|No pudimos|No sabemos si|No hay conexión|No alcanzó|no se envió/;
/** Como la persona: «Reintentar» si está; si no, la escoge otra vez. */
async function otraVez(f: Foto) {
  const boton = ['Reintentar', 'Subir otra vez', 'Probar otra vez', 'Subir fotos', 'Intentar otra vez'].find((b) => f.quien.hayBoton(b));
  if (boton) await f.quien.tocar(boton);
  else await f.mandar();
}
const [primera] = Object.keys(preparar);
describe.each(Object.keys(preparar))('%s', (cual) => {
  it('sin señal lo dice, y después sube una', async () => {
    const f = await preparar[cual]();
    // La pregunta por el servidor puede tardar: aquí falla la subida misma.
    red.cortarAntes(f.peticion);
    await f.mandar();
    if (f.quien.hayBoton('Subir fotos')) await f.quien.tocar('Subir fotos');
    await vuelveLaSenal(f.quien);
    anotar(f.quien, `${cual}, sin señal`);
    expect(f.quien.dice()).toMatch(LO_DICE);
    expect(await f.cuantas()).toBe(0);
    await otraVez(f);
    anotar(f.quien, `${cual}, otra vez`);
    expect(f.quien.dice()).not.toMatch(LO_DICE);
    expect(await f.cuantas()).toBe(1);
  }, 60_000);
  it('con la respuesta perdida queda una sola', async () => {
    const f = await preparar[cual]();
    red.cortarDespues(f.peticion);
    await f.mandar();
    if (f.quien.hayBoton('Subir fotos')) await f.quien.tocar('Subir fotos');
    await vuelveLaSenal(f.quien);
    anotar(f.quien, `${cual}, cortada`);
    if (LO_DICE.test(f.quien.dice())) await otraVez(f);
    anotar(f.quien, `${cual}, cortada y otra vez`);
    expect(f.quien.dice()).not.toMatch(LO_DICE);
    expect(await f.cuantas()).toBe(1);
  }, 60_000);
  it('lento: dice que va, un toque de más no la repite y queda una', async () => {
    const f = await preparar[cual]();
    const { quien } = f;
    red.olvidar();
    red.lenta(cual === primera ? 8000 : 1500);
    await f.mandar((b) => tocarYa(quien, b));
    await pasar(300);
    if (quien.hayBoton('Subir fotos')) await tocarYa(quien, 'Subir fotos', 2);
    await pasar(1000);
    anotar(quien, `${cual}, lento`);
    expect(quien.dice()).toMatch(/Subiendo|Guardando/);
    // Tocar otra vez mientras va, sin escoger otra: no manda nada.
    if (quien.hayBoton('Tomar foto')) await tocarYa(quien, 'Tomar foto');
    await hasta(quien, () => red.peticiones.some((x) => f.peticion.test(`${x.metodo} ${x.ruta}`) && x.estado !== null), 40_000);
    red.normal();
    await quien.calma();
    anotar(quien, `${cual}, lento y llegó`);
    expect(red.lineas().filter((l) => f.peticion.test(l))).toHaveLength(1);
    expect(quien.dice()).not.toMatch(LO_DICE);
    expect(quien.dice()).not.toMatch(/Subiendo|Guardando/);
    expect(await f.cuantas()).toBe(1);
  }, 90_000);
});

it('la invitación creada con la respuesta perdida: dice que ya hay una y cómo hacer otra', async () => {
  const { quien, id } = await propio();
  await quien.abrir(`/mi-arriendo/${id}/invitar`, { deCero: true });
  red.cortarDespues(/POST .*invitacion/);
  await quien.tocar('crear-invitacion');
  await vuelveLaSenal(quien);
  anotar(quien, 'invitar cortado');
  expect(mensajes).toHaveLength(0);
  expect((await quien.pide(() => obtenerMiArriendo(id))).invitacion?.estado).toBe('ABIERTA');
  if (quien.porId('crear-invitacion')) await quien.tocar('crear-invitacion');
  anotar(quien, 'invitar otra vez');
  expect(quien.dice()).toContain('anula');
});
