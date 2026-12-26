// Un arreglo de principio a fin en las dos cuentas: pedirlo, la visita, las notas, cómo quedó, «sigue dañado» y otro anotado
// por quien arrienda. Quién lo paga es de la plata (agente A).
import { listarMisSolicitudes } from '../../src/api/mantenimiento';
import { elegir } from '../archivos';
import { enDias, type Pareja, pareja } from '../personas';
import { red } from '../red';
import { anotar, contestar, marcar, ponerFecha, preguntas, ver } from './comun';

let p: Pareja;
let id: string;
beforeAll(async () => {
  p = await pareja({ fecha_inicio: enDias(-20), fecha_fin: enDias(345) });
});

it('quien vive ahí lo pide con una foto; con la respuesta perdida queda uno solo', async () => {
  const { i } = p;
  await ver(i, '/solicitudes', { deCero: true });
  await ver(i, '/nueva-solicitud');

  await marcar(i, 'Agua');
  await i.escribir('Cuéntale a tu arrendador', 'Gotea la llave del lavaplatos');
  elegir('cocina.jpg');
  await i.tocar('Tomar foto');
  anotar(i, 'llena');
  red.cortarDespues('POST /solicitudes-mantenimiento');
  await i.tocar('Enviar');
  anotar(i, 'pedido cortado');
  await i.tocar('Enviar');
  expect(i.dice()).toContain('Listo, ya lo pediste');
  const lista = await i.pide(() => listarMisSolicitudes(p.id));
  expect(lista).toHaveLength(1);
  id = lista[0].id;
  await ver(i, '/solicitudes', { deCero: true });
  await ver(i, `/solicitud/${id}`);
});

it('quien arrienda pone la visita y agrega una nota', async () => {
  const { a, i } = p;
  await ver(a, '/panel', { deCero: true });
  await ver(a, '/mantenimiento');
  await ver(a, `/mantenimiento/${id}`);
  await a.tocar('cambiar-visita');
  await a.seguir();
  anotar(a, 'visita');
  await ponerFecha(a, 'El día (opcional)', enDias(2));
  await marcar(a, 'Mañana');
  await a.escribir('Nombre de quien arregla', 'Don Pedro');
  await a.tocar('Guardar');
  anotar(a, 'visita guardada');
  await ver(a, `/mantenimiento/${id}`);
  await ver(a, `/mantenimiento/${id}/agregar`);
  await a.escribir('¿Qué pasó?', 'Va el plomero el lunes');
  red.cortarDespues('/seguimientos');
  await a.tocar('Guardar');
  anotar(a, 'nota cortada');
  await a.tocar('Guardar');
  await ver(i, `/solicitud/${id}`, { deCero: true });
  expect(i.dice()).toContain('Va el plomero el lunes');
  // Quién lo arregla es solo de quien arrienda.
  expect(i.dice()).not.toContain('Don Pedro');
  expect(i.dice()).toContain('en la mañana');
  await ver(i, `/solicitud/${id}/agregar`);
  await ver(i, '/alertas');
});

it('dice cómo quedó, con costo y factura; quien vive ahí dice que sigue dañado', async () => {
  const { a, i } = p;
  await ver(a, `/mantenimiento/${id}/como-quedo`, { deCero: true });
  elegir('bano.jpg');
  await a.tocar('Tomar foto');
  await a.escribir('¿Cuánto costó? (opcional)', '80000');
  await a.tocar('ver-factura');
  anotar(a, 'con factura');
  red.cortarDespues(/PATCH|POST/);
  await a.tocar('Guardar');
  anotar(a, 'como quedo cortado');
  expect(a.dice()).toContain('No sabemos si quedó guardado');
  await a.tocar('Guardar');
  if (a.hayBoton('Guardar lo que falta')) await a.tocar('Guardar lo que falta');
  anotar(a, 'como quedo');
  await ver(a, `/mantenimiento/${id}`);
  await ver(i, '/mi-panel', { deCero: true });
  await ver(i, `/solicitud/${id}`);
  await i.tocar('sigue-danado');
  await i.seguir();
  anotar(i, 'sigue');
  await i.escribir('Cuenta qué pasa', 'Volvió a gotear por la noche');
  await i.tocar('Decírselo a Marta');
  anotar(i, 'dijo que sigue');
  await ver(a, `/mantenimiento/${id}`, { deCero: true });
});

it('lo terminan otra vez y queda cerrado', async () => {
  const { a, i } = p;
  await a.abrir(`/mantenimiento/${id}/como-quedo`, { deCero: true });
  await a.tocar('Guardar');
  anotar(a, 'segunda vez');
  await i.abrir(`/solicitud/${id}`, { deCero: true });
  await i.tocar('quedo-bien');
  if (preguntas.length > 0) await contestar(i, preguntas.at(-1)!.botones.at(-1)!.text!);
  expect(i.dice()).toContain('Dijiste que quedó bien');
  await ver(a, `/mantenimiento/${id}`, { deCero: true });
  await ver(a, '/mantenimiento/terminados');
  await ver(i, '/solicitudes', { deCero: true });
});

it('quien arrienda anota uno propio', async () => {
  const { a, i } = p;
  await ver(a, '/mantenimiento/nuevo', { deCero: true });
  await a.tocar('Camilo Peña');
  anotar(a, 'nuevo propio');
  await a.escribir('¿Qué se dañó?', 'Cambié el bombillo de la entrada');
  red.cortarDespues(/POST .*arreglos/);
  await a.tocar('Guardar');
  anotar(a, 'propio cortado');
  await a.tocar('Guardar');
  anotar(a, 'propio');
  expect(await i.pide(() => listarMisSolicitudes(p.id))).toHaveLength(2);
  await ver(i, '/alertas', { deCero: true });
});
