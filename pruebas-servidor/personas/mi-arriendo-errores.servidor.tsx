// «Mi arriendo»: cada error que el servidor da de verdad, provocado, con lo que dice la app y a dónde lleva.
import { crearContrato } from '../../src/api/contratos';
import {
  anotarDano,
  anotarPagoPropio,
  anularInvitacion,
  anularPagoPropio,
  corregirMiArriendo,
  crearMiArriendo,
  invitar,
  obtenerMiArriendo,
  terminarMiArriendo,
} from '../../src/api/miArriendo';
import { elegir } from '../archivos';
import { arrendador, clave, enDias, inquilino, lugar, mesHace, type Persona } from '../personas';
import { red } from '../red';
import { anotar, contestar, marcar, mientras, ponerFecha } from './comun';

let i: Persona;
let a: Persona;
beforeAll(async () => {
  a = await arrendador();
  i = await inquilino('Laura Gil');
});
const mes = (n: number) => mesHace(n).slice(0, 7);
const nuevo = (desde = 5) =>
  i.pide(() => crearMiArriendo({ lugar: 'La pieza', valor_centavos: 60_000_000, dia_pago: 1, desde: mes(desde) }, clave()));
const pagar = (id: string, m: number) =>
  i.pide(() => anotarPagoPropio(id, { mes: mes(m), valor_centavos: 60_000_000, fecha: mesHace(m), medio: 'EFECTIVO' }, null, clave()));

async function hastaRevisar(quien: Persona, enlace: string, marcados: string[], unidad?: string) {
  await quien.abrir('/invitacion', { deCero: true });
  await quien.escribir('El enlace o el código', enlace);
  await quien.tocar('abrir-invitacion');
  for (const m of marcados) await marcar(quien, m);
  await quien.tocar('seguir-invitacion');
  anotar(quien, 'datos');
  if (unidad) {
    await marcar(quien, 'Uno que ya agregué');
    anotar(quien, 'los míos');
    await marcar(quien, unidad);
  } else {
    await quien.escribir('Dirección', 'Calle 1 # 2-3');
    await quien.escribir('Ciudad', 'Cali');
    await marcar(quien, 'Habitación');
  }
  await quien.escribir('Celular', '3101112233');
  await quien.tocar('seguir-existente');
  await marcar(quien, 'De palabra');
  await quien.tocar('seguir-existente');
  await quien.tocar('seguir-existente');
}

it('no deja correr el inicio si hay pagos de antes', async () => {
  const { id } = await nuevo();
  await pagar(id, 4);
  await i.abrir(`/mi-arriendo/${id}/editar`);
  await i.cambiar('Anotas desde');
  await ponerFecha(i, 'Desde qué mes', mesHace(2));
  await i.tocar('Guardar');
  expect(i.dice()).toContain('Ya hay pagos anotados de meses anteriores. Anúlalos primero.');
  expect(red.ultima('PATCH ')?.respuesta).toMatchObject({ codigo: 'HAY_PAGOS_ANTES' });
  await i.pide(() => terminarMiArriendo(id));
});

it('anotar en un mes que ya no es del arriendo, y anular un pago ya anulado', async () => {
  const { id } = await nuevo();
  await i.abrir(`/mi-arriendo/${id}/pago?mes=${mes(5)}`);
  await corregirMiArriendo(id, { desde: mes(2) });
  await marcar(i, 'Efectivo');
  await i.tocar('Guardar');
  expect(red.ultima('POST ')?.respuesta).toMatchObject({ codigo: 'MES_FUERA_DEL_ARRIENDO' });
  expect(i.dice()).toContain('Ese mes no es de este arriendo.');
  const p = await pagar(id, 1);
  await i.abrir(`/mi-arriendo/${id}/mes?mes=${mes(1)}`, { deCero: true });
  await anularPagoPropio(id, p.id);
  await i.tocar(`anular-${p.id}`);
  await contestar(i, 'Anularla');
  anotar(i, 'anular ya anulado');
  expect(red.ultima(`/pagos/${p.id}/anular`)?.respuesta).toMatchObject({ codigo: 'PAGO_YA_ANULADO' });
  expect(i.dice()).toContain('Ver los anulados (1)');
  await i.pide(() => terminarMiArriendo(id));
});

it('una segunda invitación, y responder una ya resuelta', async () => {
  const { id } = await nuevo();
  await i.abrir(`/mi-arriendo/${id}/invitar`);
  const primera = await invitar(id, { con_fotos: false, con_danos: false });
  await i.tocar('crear-invitacion');
  anotar(i, 'ya hay invitacion');
  expect(red.ultima('/invitaciones')?.respuesta).toMatchObject({ codigo: 'YA_HAY_INVITACION' });
  // Lo nuevo ya se ve: se puede anular y crear otra.
  expect(i.dice()).toContain('Anular la invitación');
  await hastaRevisar(a, primera.url, []);
  await a.tocar('enviar-invitacion');
  await i.abrir(`/mi-arriendo/${id}/quien-arrienda`, { deCero: true });
  await anularInvitacion(id, primera.id);
  await i.tocar('no-es');
  anotar(i, 'ya resuelta');
  expect(red.ultima('/respuesta')?.respuesta).toMatchObject({ codigo: 'INVITACION_YA_RESUELTA' });
  // Quien arrienda, con la pantalla todavía abierta, ya no puede corregirla.
  await a.abrir('/invitacion');
  await a.escribir('El enlace o el código', primera.url);
  await a.tocar('abrir-invitacion');
  expect(a.dice()).toContain('Esa invitación no abre');
  await i.pide(() => terminarMiArriendo(id));
});

it('un pago que se anuló mientras quien arrienda lo miraba, y dos pagos completos del mismo mes', async () => {
  const { id } = await nuevo();
  const uno = await pagar(id, 1);
  await pagar(id, 1);
  const inv = await i.pide(() => invitar(id, { con_fotos: false, con_danos: false }));
  await hastaRevisar(a, inv.url, ['recibi-todos']);
  await a.tocar('enviar-invitacion');
  anotar(a, 'dos del mismo mes');
  expect(red.ultima('/tomar')?.respuesta).toMatchObject({ codigo: 'PERIODO_YA_PAGADO' });
  expect(a.dice()).toContain('Marcaste dos pagos completos del mismo mes. Deja solo uno.');
  await mientras(a, i, () => anularPagoPropio(id, uno.id));
  // Vuelve a los datos ya escritos.
  await a.tocar('seguir-invitacion');
  for (let paso = 0; paso < 3; paso += 1) await a.tocar('seguir-existente');
  await a.tocar('enviar-invitacion');
  anotar(a, 'pago no compartido');
  expect(red.ultima('/tomar')?.respuesta).toMatchObject({ codigo: 'PAGO_NO_COMPARTIDO' });
  // Se queda en los pagos, ya sin el que quitaron y con el otro marcado.
  expect(a.dice()).toContain('Laura quitó uno de los pagos que marcaste. Mira los que quedan.');
  expect(a.dice()).toContain('Marcaste 1 de 1');
  await a.tocar('seguir-invitacion');
  for (let paso = 0; paso < 3; paso += 1) await a.tocar('seguir-existente');
  await a.tocar('enviar-invitacion');
  expect(a.dice()).toContain('Falta que Laura diga que sí');
  await i.pide(() => terminarMiArriendo(id));
});

it('la unidad se ocupó después de proponerla: quien vive ahí lo sabe y no puede aceptar', async () => {
  const { id } = await nuevo();
  const suyo = await lugar(a);
  const inv = await i.pide(() => invitar(id, { con_fotos: false, con_danos: false }));
  await hastaRevisar(a, inv.url, [], `unidad-${suyo.unidad.id}`);
  await a.tocar('enviar-invitacion');
  await i.abrir(`/mi-arriendo/${id}/quien-arrienda`, { deCero: true });
  await marcar(i, 'casilla-entiendo');
  await mientras(i, a, () =>
    crearContrato({
      unidad_id: suyo.unidad.id,
      inquilino_nuevo: { nombre: 'Otra Persona', cedula: '1099887766', telefono: '3109876543' },
      tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
      canon_centavos: 100_000_000,
      dia_pago: 5,
      forma_pago: 'Transferencia',
      datos_recaudo: 'Cuenta 000',
      fecha_inicio: enDias(-10),
      fecha_fin: enDias(300),
    }),
  );
  await i.tocar('boton-decision');
  anotar(i, 'ya no vale');
  expect(red.ultima('/respuesta')?.respuesta).toMatchObject({ codigo: 'PROPUESTA_YA_NO_VALE' });
  expect(i.dice()).toContain('Lo que te propusieron ya no se puede hacer');
  await i.abrir(`/mi-arriendo/${id}/quien-arrienda`, { deCero: true });
  anotar(i, 'ya no vale, otra vez');
  await i.pide(() => terminarMiArriendo(id));
});

it('hasta cinco a la vez, cinco fotos por daño, y una foto que no es foto', async () => {
  i = await inquilino('Laura Gil');
  const ids: string[] = [];
  for (let n = 0; n < 5; n += 1) ids.push((await nuevo()).id);
  await i.abrir('/mis-arriendos', { deCero: true });
  anotar(i, 'cinco');
  await i.abrir('/mi-arriendo/nuevo');
  await i.escribir('¿Cómo le dices al lugar?', 'Otro más');
  await i.escribir('¿Cuánto pagas al mes?', '500000');
  await marcar(i, '10');
  await i.tocar('Empezar');
  expect(red.ultima('POST ')?.respuesta).toMatchObject({ codigo: 'DEMASIADOS_ARRIENDOS' });
  expect(i.dice()).toContain('Puedes llevar hasta 5 a la vez. Termina alguno para empezar otro.');
  const dano = await i.pide(() => anotarDano(ids[0], { que_paso: 'Se rompió la chapa' }, clave()));
  await i.abrir(`/mi-arriendo/${ids[0]}/dano?danoId=${dano.id}`, { deCero: true });
  elegir('falsa.jpg');
  await i.tocar('Tomar foto');
  anotar(i, 'foto falsa');
  for (let n = 0; n < 5; n += 1) {
    elegir('bano.jpg');
    await i.tocar('Tomar foto');
  }
  expect(i.hayBoton('Tomar foto')).toBe(false);
  anotar(i, 'cinco fotos');
  await i.abrir('/mi-panel', { deCero: true });
  anotar(i, 'inicio con cinco');
  expect((await i.pide(() => obtenerMiArriendo(ids[0]))).estado).toBe('ACTIVO');
});
