// Con 30 contratos, 36 meses y 300 avisos: las listas largas no arman todas las filas de una vez, y lo que dicen cuadra.
import { Text } from 'react-native';

import { anotarPagoPropio, crearMiArriendo } from '../../src/api/miArriendo';
import type { Href } from '../navegador';
import { clave, guardarEscenario, inquilino, mesHace, type Persona } from '../personas';
import { anotar, propias } from './comun';
import { volumen, type Volumen } from './volumen';

let v: Volumen;
let solo: Persona;
let propio: string;
beforeAll(async () => {
  v = await volumen();
  solo = await inquilino('Laura Gil');
  propio = (
    await solo.pide(() =>
      crearMiArriendo({ lugar: 'La pieza', valor_centavos: 60_000_000, dia_pago: 1, desde: mesHace(35).slice(0, 7) }, clave()),
    )
  ).id;
  for (let m = 35; m > 0; m -= 1) {
    await solo.pide(() =>
      anotarPagoPropio(propio, { mes: mesHace(m).slice(0, 7), valor_centavos: 60_000_000, fecha: mesHace(m), medio: 'EFECTIVO' }, null, clave()),
    );
  }
}, 300_000);

const medidas: string[] = [];
async function medir(quien: Persona, href: Href) {
  await quien.abrir(quien.tipo === 'arrendador' ? '/panel' : '/mi-panel', { deCero: true });
  const antes = performance.now();
  await quien.abrir(href);
  const ms = Math.round(performance.now() - antes);
  const textos = quien.raiz!.root.findAllByType(Text).length;
  medidas.push(`${quien.tipo} ${String(href).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'ID')}: ${textos} textos, ${ms} ms, ${propias(quien).length} peticiones`);
  anotar(quien, String(href));
  return textos;
}

it('quien arrienda', async () => {
  const [c] = v.contratos;
  const rutas = [
    '/panel', '/contratos-arrendador', '/inmuebles', `/inmueble/${v.inmuebles[0]}`, '/alertas-arrendador', '/mantenimiento',
    '/mantenimiento/terminados', `/contrato/${c}/historia`, `/inmueble/${v.inmuebles[0]}/unidad/${v.unidades[0]}/historia`,
    '/me-pago', '/mantenimiento/nuevo', '/contrato/nuevo', '/contrato/existente', '/pendientes', '/por-decidir', `/contrato/${c}/expediente`, '/que-hacer',
  ];
  for (const r of rutas) await medir(v.a, r);
  guardarEscenario('volumen', {
    arrendador: { de: v.a, rutas },
    inquilino: { de: v.i, rutas: ['/mi-panel', '/alertas', `/mi-contrato/${c}/historia`, `/mi-contrato/${c}/pagos-anotados`, '/solicitudes'] },
    solo: { de: solo, rutas: ['/mi-panel', `/mi-arriendo/${propio}/pagos`, `/mi-arriendo/${propio}/pago`, `/mi-arriendo/${propio}/invitar`] },
  });
}, 300_000);
it('quien vive ahí', async () => {
  const [c] = v.contratos;
  for (const r of ['/mi-panel', '/alertas', `/mi-contrato/${c}/historia`, `/mi-contrato/${c}/pagos-anotados`, '/solicitudes']) await medir(v.i, r);
  for (const r of ['/mi-panel', `/mi-arriendo/${propio}/pagos`, `/mi-arriendo/${propio}/pago`, `/mi-arriendo/${propio}/invitar`]) await medir(solo, r);
}, 300_000);
afterAll(() => void process.stdout.write(`${medidas.join('\n')}\n`));
declare const process: { stdout: { write(t: string): void } };
