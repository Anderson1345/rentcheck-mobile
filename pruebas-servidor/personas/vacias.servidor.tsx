// Las cuentas recién creadas, sin nada: ninguna pantalla se cae, ni pide de más, ni dice que algo falló.
import { rutasDe } from '../navegador';
import { arrendador, guardarEscenario, inquilino, type Persona } from '../personas';
import { anotar, propias } from './comun';

const DINAMICA = /\[|galeria|diagnostico|codigo/;
const sinId = (rol: 'arrendador' | 'inquilino') => rutasDe(rol).filter((r) => !DINAMICA.test(r));
const quienes: Record<string, { de: Persona; rutas: string[] }> = {};

it.each([
  ['arrendador', '/panel', arrendador],
  ['inquilino', '/mi-panel', inquilino],
] as const)('%s sin nada', async (rol, inicio, crear) => {
  const quien = await crear();
  const rutas = sinId(rol);
  quienes[rol] = { de: quien, rutas };
  const mal: string[] = [];
  for (const ruta of rutas) {
    await quien.abrir(inicio, { deCero: true });
    await quien.abrir(ruta);
    anotar(quien, `vacía ${ruta}`);
    if (propias(quien).length > 4) mal.push(`${ruta} pide ${propias(quien).join(', ')}`);
    // Sin nadie a quien escoger, algunas mandan de una a otra pantalla.
    if (quien.textos().length < 2 && !quien.salto) mal.push(`${ruta} no dice nada`);
    // Sin portal, las públicas quedan tapadas por «Ahora no está disponible».
    if (quien.dice().includes('Ahora no está disponible')) continue;
    if (/inesperado|undefined|NaN|object Object|No encontrado|Reintentar/.test(quien.dice())) mal.push(`${ruta} dice ${quien.dice()}`);
  }
  expect(mal).toEqual([]);
}, 110_000);

it('deja el escenario', () => {
  guardarEscenario('vacias', quienes);
});
