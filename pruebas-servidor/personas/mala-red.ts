// Un envío con el servidor apagado, cayéndose después de guardar y lento con dos toques: la app lo dice, no pierde lo escrito, no
// lo manda dos veces y el botón vuelve a servir.
import type { Persona } from '../personas';
import { red } from '../red';
import { pasar } from '../telefono';
import { anotar, hasta, tocarYa, vuelveLaSenal } from './comun';

export interface Envio {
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

const DE_CONEXION = /No hay conexión|No pudimos conectar|No sabemos si|No alcanzó|No se aplicó|No se creó/;
export function probarConMalaRed(preparar: Record<string, () => Promise<Envio>>) {
const [primero] = Object.keys(preparar);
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
    if (!e.quien.salto) expect(e.quien.dice()).not.toMatch(DE_CONEXION);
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
    // Si ya pasó a otra pantalla, la de antes no se ve.
    if (!e.quien.salto) expect(e.quien.dice()).not.toMatch(DE_CONEXION);
    expect(e.quien.dice()).not.toContain('no se pudo generar');
    expect(await e.quedaron()).toEqual(e.esperado);
  }, 60_000);
  it('lento, con dos toques: dice que va y se manda una vez', async () => {
    const e = await preparar[cual]();
    red.olvidar();
    // Entre el primer segundo, que es lo que se mira, y el octavo no pasa nada más: solo uno espera los ocho.
    red.lenta(cual === primero ? 8000 : 1500);
    await tocarYa(e.quien, e.boton, 2);
    await pasar(1000);
    anotar(e.quien, `${cual}, lento`);
    // Una hoja quita sus botones mientras envía, y lo dice.
    expect(boton(e)?.ocupado ?? /…/.test(e.quien.dice())).toBe(true);
    await hasta(e.quien, () => red.peticiones.some((x) => e.peticion.test(`${x.metodo} ${x.ruta}`) && x.estado !== null), 30_000);
    red.normal();
    await e.quien.calma();
    expect(red.lineas().filter((l) => e.peticion.test(l))).toHaveLength(1);
    expect(await e.quedaron()).toEqual(e.esperado);
  }, 90_000);
});
}
