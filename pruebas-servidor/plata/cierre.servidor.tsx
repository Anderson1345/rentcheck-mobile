// El cierre de un mes que ya terminó: los dos ven el mismo resumen, dicen si está bien y, si algo cambia, se vuelve a mirar.
import { obtenerCierre } from '../../src/api/historia';
import { anotarPago } from '../../src/api/pagos';
import { compartidos } from '../archivos';
import { clave, enDias, type Persona } from '../personas';
import { red } from '../red';
import { type ConMeses, conTresVencidos, errorDe, mientras } from './ayudas';

let p: ConMeses;
let mes: string;
beforeAll(async () => {
  p = await conTresVencidos();
  mes = p.P[0].slice(0, 7);
  await p.a.pide(() => anotarPago(p.id, { monto_centavos: 40_000_000, fecha: enDias(0), periodo: p.P[0], medio: 'EFECTIVO' }, clave()));
});
const ruta = (quien: Persona) => `/${quien === p.a ? 'contrato' : 'mi-contrato'}/${p.id}/mes/${mes}`;

it('los dos ven lo mismo, bajan el PDF y dicen que está bien; si cambia, se mira otra vez', async () => {
  const { a, i, id } = p;
  const suyo = await a.pide(() => obtenerCierre('arrendador', id, mes));
  const mio = await i.pide(() => obtenerCierre('inquilino', id, mes));
  expect(mio.huella).toBe(suyo.huella);
  for (const quien of [a, i]) {
    await quien.abrir(ruta(quien), { deCero: true });
    expect(quien.dice()).toContain('Arriendo | $1.000.000 | Van $400.000. Faltan $600.000');
    const antes = compartidos.length;
    await quien.tocar('Descargar el resumen');
    expect(compartidos).toHaveLength(antes + 1);
    expect(new TextDecoder().decode(compartidos.at(-1)?.contenido.slice(0, 5))).toBe('%PDF-');
  }
  await i.abrir(ruta(i), { deCero: true });
  red.cortarDespues('/conforme');
  await i.tocar('Está bien');
  // Sí llegó: al volver a leerlo ya lo dice, sin repetirlo.
  expect(i.dice()).toContain('Tú: De acuerdo');
  await a.abrir(ruta(a), { deCero: true });
  expect(a.dice()).toContain('Camilo: De acuerdo');
  // Mientras quien arrienda lo mira, anota lo que faltaba desde otro teléfono.
  await mientras(a, a, () => anotarPago(id, { monto_centavos: 60_000_000, fecha: enDias(0), periodo: p.P[0], medio: 'EFECTIVO' }, clave()));
  await a.tocar('Está bien');
  expect(errorDe('/conforme')).toMatchObject({ codigo: 'CIERRE_CAMBIO' });
  expect(a.dice()).toContain('El resumen cambió desde que lo viste. Míralo otra vez.');
  expect(a.dice()).toContain('Todo está pagado');
  await a.tocar('Está bien');
  expect(a.dice()).toContain('Tú: De acuerdo');
  await i.abrir(ruta(i), { deCero: true });
  expect(i.dice()).toContain('Tú: Estuviste de acuerdo el');
  await i.tocar('Está bien con el cambio');
  const fin = await i.pide(() => obtenerCierre('inquilino', id, mes));
  expect(fin.conformes).toMatchObject({ arrendador: { estado: 'VIGENTE' }, inquilino: { estado: 'VIGENTE' } });
});
