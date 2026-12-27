// Los papeles del arriendo en las dos cuentas: cartas guardadas, el expediente, los enlaces privados, los avisos de cobro, los
// documentos del contrato y la historia con sus filtros.
import { Linking } from 'react-native';

import { crearEnlace, listarEnlaces } from '../../src/api/enlaces';
import { anotarPago } from '../../src/api/pagos';
import { guardarSoporte, listarSoportes, obtenerAvisosCobro, retirarSoporte } from '../../src/api/papeles';
import { puedeContactar } from '../../src/cobro/horario';
import { crearSolicitud } from '../../src/api/mantenimiento';
import { listarDocumentos } from '../../src/api/contratos';
import { archivo, compartidos, elegir } from '../archivos';
import { direccionLocal } from '../direccion';
import { clave, enDias, mesHace, pareja, type Pareja, type Persona } from '../personas';
import { red } from '../red';
import { pasar } from '../telefono';
import { saltarADia, volverAlPresente } from '../tiempo';
import { anotar, anotarTexto, contestar, hasta, marcar, mensajes, mientras, paginaPublica, ponerFecha, sql, tocarYa, ver, vuelveLaSenal } from './comun';

let p: Pareja;
let pagoId: string;
const empieza = (b: Uint8Array | undefined) => String.fromCharCode(...(b ?? new Uint8Array()).slice(0, 4));
beforeAll(async () => {
  p = await pareja();
  const pago = await p.a.pide(() =>
    anotarPago(p.id, { periodo: mesHace(2), monto_centavos: 100_000_000, fecha: enDias(-50), medio: 'EFECTIVO' } as never, clave()),
  );
  pagoId = pago.id;
  await p.i.pide(() =>
    crearSolicitud({ unidadId: p.unidadId, descripcion: 'Gotea la llave', urgencia: 'MEDIO', adjunto: null, claveIdempotencia: clave() }),
  );
});

describe('las cartas guardadas', () => {
  it('quien arrienda guarda una con mala señal y queda una', async () => {
    const { a } = p;
    await ver(a, `/contrato/${p.id}/cartas`, { deCero: true });
    await a.tocar('guardar-un-papel');
    await a.seguir();
    await a.tocar('Guardar');
    anotar(a, 'vacía');
    elegir('falsa.jpg');
    await a.tocar('Tomar foto');
    await marcar(a, 'Una carta');
    await a.escribir('¿Cómo se llama?', 'Carta de la administración');
    await ponerFecha(a, '¿Qué fecha dice?', enDias(-3));
    await a.tocar('Guardar');
    anotar(a, 'foto falsa');
    expect(red.ultima('POST ')?.respuesta).toMatchObject({ codigo: 'ARCHIVO_CONTENIDO_INVALIDO' });
    await a.tocar('Quitar');
    elegir('papel.pdf');
    await a.tocar('Subir PDF');
    anotar(a, 'con PDF');
    red.cortarDespues('/soportes');
    await a.tocar('Guardar');
    anotar(a, 'cortada');
    await vuelveLaSenal(a);
    await a.tocar('Guardar');
    expect(a.salto?.como).toBe('back');
    expect((await a.pide(() => listarSoportes('arrendador', p.id))).soportes).toHaveLength(1);
  });

  it('quien vive ahí la ve y guarda la suya; cada quien retira solo la suya, y una sola vez', async () => {
    const { a, i } = p;
    await ver(i, `/mi-contrato/${p.id}/cartas`, { deCero: true });
    const suya = await i.pide(() =>
      guardarSoporte('inquilino', p.id, { tipo: 'COMUNICACION', titulo: 'Respuesta del gas', fecha_documento: enDias(-1) } as never, archivo('factura.jpg'), clave()),
    );
    await ver(i, `/mi-contrato/${p.id}/carta?soporteId=${suya.id}`, { deCero: true });
    await i.tocar('ver-el-papel');
    anotar(i, 'viendo');
    const { soportes } = await a.pide(() => listarSoportes('arrendador', p.id));
    const ajena = soportes.find((s) => s.id === suya.id)!;
    await ver(a, `/contrato/${p.id}/carta?soporteId=${ajena.id}`, { deCero: true });
    expect(a.dice()).not.toContain('Retirarlo');
    await expect(a.pide(() => retirarSoporte('arrendador', p.id, ajena.id, 'x'))).rejects.toMatchObject({ codigo: 'NO_ES_TU_SOPORTE' });
    await i.abrir(`/mi-contrato/${p.id}/carta?soporteId=${suya.id}`, { deCero: true });
    await i.tocar('retirar-carta');
    await marcar(i, 'casilla-entiendo');
    await i.tocar('boton-decision');
    anotar(i, 'sin motivo');
    await i.escribir('El motivo', 'Era de otro mes');
    // Desde el otro celular ya la había retirado.
    await mientras(i, i, () => retirarSoporte('inquilino', p.id, suya.id, 'Me equivoqué'));
    await i.tocar('boton-decision');
    anotar(i, 'ya retirada');
    expect(red.ultima('/retirar')?.respuesta).toMatchObject({ codigo: 'SOPORTE_YA_RETIRADO' });
    await ver(a, `/contrato/${p.id}/carta?soporteId=${suya.id}`, { deCero: true });
    expect(a.dice()).toContain('Solo lo puede abrir quien lo guardó');
    await ver(a, `/contrato/${p.id}/cartas`, { deCero: true });
  });

  it('con 50 no caben más', async () => {
    const { a } = p;
    await a.abrir(`/contrato/${p.id}/guardar-carta`, { deCero: true });
    sql(`insert into "SoporteContrato" select gen_random_uuid(), s.* from (select ${columnas('SoporteContrato')} from "SoporteContrato" where contrato_id = '${p.id}' and retirado_en is null limit 1) s, generate_series(1, 49)`);
    elegir('sala.jpg');
    await a.tocar('Tomar foto');
    await marcar(a, 'Otro papel');
    await a.escribir('¿Cómo se llama?', 'Una más');
    await ponerFecha(a, '¿Qué fecha dice?', enDias(-3));
    await a.tocar('Guardar');
    anotar(a, 'llena');
    expect(red.ultima('POST ')?.respuesta).toMatchObject({ codigo: 'DEMASIADOS_SOPORTES' });
    expect(a.dice()).toContain('Ya no caben más papeles');
    await ver(a, `/contrato/${p.id}/cartas`, { deCero: true });
    expect(a.dice()).toContain('Ya hay 50. Retira alguno');
  });
});
/** Las columnas de una tabla, sin la llave, para copiar una fila. */
const columnas = (tabla: string) =>
  sql(`select string_agg(quote_ident(column_name), ', ' order by ordinal_position) from information_schema.columns where table_name = '${tabla}' and column_name <> 'id'`).trim();

describe('el expediente', () => {
  const ruta = (quien: Persona) => (quien.tipo === 'arrendador' ? `/contrato/${p.id}/expediente` : `/mi-contrato/${p.id}/expediente`);
  it.each(['a', 'i'] as const)('se arma en PDF y en ZIP, se puede cancelar, y el sexto espera (%s)', async (cual) => {
    const quien = p[cual];
    await ver(quien, ruta(quien), { deCero: true });
    const habia = compartidos.length;
    await quien.tocar('crear-expediente');
    await hasta(quien, () => compartidos.length > habia);
    expect(empieza(compartidos.at(-1)?.contenido)).toBe('%PDF');
    expect(compartidos.at(-1)?.nombre).toBe('expediente.pdf');
    anotar(quien, 'uno pedido');
    await marcar(quien, 'seccion-SOPORTES');
    anotar(quien, 'sin las cartas');
    await quien.cambiar('Cómo');
    await marcar(quien, 'ZIP con originales');
    await quien.tocar('crear-expediente');
    await hasta(quien, () => compartidos.length > habia + 1);
    anotar(quien, 'zip pedido');
    expect(empieza(compartidos.at(-1)?.contenido).slice(0, 2)).toBe('PK');
    expect(compartidos.at(-1)).toMatchObject({ nombre: 'expediente.zip', tipo: 'application/zip' });
    // Se cancela a mitad de camino.
    const antes = compartidos.length;
    red.lenta(1500);
    await tocarYa(quien, 'crear-expediente');
    await pasar(100);
    anotar(quien, 'armándolo');
    expect(quien.dice()).toContain('Puede tardar hasta tres minutos');
    await tocarYa(quien, 'cancelar-expediente');
    red.normal();
    await quien.calma();
    anotar(quien, 'cancelado');
    expect(compartidos).toHaveLength(antes);
    expect(quien.dice()).not.toContain('Armándolo');
    // Con la pantalla abierta, otro celular pide los que quedaban.
    const quedan = Number(/Puedes pedir (\d+) más/.exec(quien.dice())?.[1]);
    for (let n = 0; n < quedan; n += 1) {
      await mientras(quien, quien, () => red.pedir(`${direccionLocal()}${rutaApi(cual)}/expediente/pdf`, { headers: { Authorization: `Bearer ${quien.controlador.obtenerToken()}` } }));
    }
    await quien.tocar('crear-expediente');
    anotar(quien, 'el sexto');
    expect(red.ultima(/expediente\/zip/)?.respuesta).toMatchObject({ codigo: 'DEMASIADOS_EXPEDIENTES' });
    expect(quien.dice()).toContain('Ya pediste varios en esta hora');
    await ver(quien, ruta(quien), { deCero: true });
    expect(quien.dice()).toContain('Ya pediste los de esta hora');
  });
  const rutaApi = (cual: 'a' | 'i') => (cual === 'a' ? `/contratos/${p.id}` : `/inquilino/contratos/${p.id}`);
});

describe('los enlaces privados', () => {
  it('se crea, se comparte, se responde por la página y no abre después de anularlo', async () => {
    const { a } = p;
    await ver(a, `/pago/${pagoId}/recibo`, { deCero: true });
    await a.tocar('enviar-por-enlace');
    anotar(a, 'hoja');
    red.cortarDespues('/enlaces');
    await a.tocar('enlace-RESPONDER_PAGO').catch(() => a.tocar('enlace-VER_RECIBO'));
    anotar(a, 'cortado');
    await vuelveLaSenal(a);
    await a.tocar('enlace-RESPONDER_PAGO').catch(() => a.tocar('enlace-VER_RECIBO'));
    anotar(a, 'repetido');
    expect(a.dice()).toContain('Ya habías creado este enlace');
    expect(red.ultima('POST ')?.respuesta).toMatchObject({ url: null });
    await a.tocar('anular-y-crear');
    anotar(a, 'otro');
    const url = /https?:\/\/\S+/.exec(mensajes.at(-1) ?? '')?.[0] as string;
    anotarTexto('mensaje', String(mensajes.at(-1)).replace(/\/e\/\S+/, '/e/…'));
    const pagina = await paginaPublica(url);
    expect(pagina.estado).toBe(200);
    anotarTexto('página', pagina.html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
    const lista = await a.pide(listarEnlaces);
    expect(lista).toHaveLength(2);
    await ver(a, '/enlaces', { deCero: true });
    await a.tocar(`Anular el enlace. ${/Anular el enlace\. ([^|]*)/.exec(a.dice())?.[1] ?? ''}`).catch(async () => tocarYa(a, 'Anular'));
    await contestar(a, 'Anular');
    anotar(a, 'anulado');
    expect((await paginaPublica(url)).estado).toBe(404);
  });

  it('con 20 vigentes no se crea otro', async () => {
    const { a } = p;
    for (let n = 0; n < 20; n += 1) await a.pide(() => crearEnlace(pagoId, 'VER_RECIBO', clave())).catch((e) => anotarTexto('enlace', String(e.codigo)));
    await a.abrir(`/pago/${pagoId}/recibo`, { deCero: true });
    await a.tocar('enviar-por-enlace');
    await a.tocar('enlace-VER_RECIBO');
    anotar(a, 'demasiados');
    expect(red.ultima('POST ')?.respuesta).toMatchObject({ codigo: 'DEMASIADOS_ENLACES' });
    expect(a.dice()).toContain('Anula alguno para crear otro');
    await ver(a, '/enlaces', { deCero: true });
  });
});

it('escribirle a quien debe queda anotado y no dice que se envió', async () => {
  const { a } = p;
  // De día y en día hábil: la ley no deja cobrar a cualquier hora.
  const ahora = Date.now();
  const horas = Array.from({ length: 24 * 9 }, (_, n) => n).find((n) => puedeContactar(new Date(ahora + n * 3_600_000)))!;
  await saltarADia(horas / 24);
  await a.entrar();
  const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await a.abrir(`/cobrar?contratoId=${p.id}`, { deCero: true });
  anotar(a, 'cobrar');
  await a.tocar('Enviar por WhatsApp');
  await a.calma();
  anotar(a, 'escribir');
  const { ultimos } = await a.pide(() => obtenerAvisosCobro(p.id));
  expect(ultimos.find((u) => u.medio === 'WHATSAPP')).toMatchObject({ hoy: true });
  await ver(a, `/cobrar?contratoId=${p.id}`, { deCero: true });
  await a.abrir(`/contrato/${p.id}/historia`, { deCero: true });
  await marcar(a, 'Pagos');
  anotar(a, 'historia');
  await ver(a, `/contrato/${p.id}/expediente`, { deCero: true });
  abrir.mockRestore();
  await volverAlPresente();
  await a.entrar();
});

describe('los documentos y la historia', () => {
  it('el contrato se ve, y si faltaba uno se genera', async () => {
    const { a, i } = p;
    await ver(a, `/contrato/${p.id}/documentos`, { deCero: true });
    await a.tocar('ver-contrato');
    expect(empieza(compartidos.at(-1)?.contenido)).toBe('%PDF');
    sql(`update "Contrato" set pdf_contrato_ruta = null where id = '${p.id}'`);
    await a.tocar('¿Falta un documento? Generar');
    await contestar(a, 'Generar').catch((e) => anotarTexto('pregunta', String(e)));
    anotar(a, 'generado');
    expect((await a.pide(() => listarDocumentos(p.id))).length).toBe(2);
    await ver(i, `/mi-contrato/${p.id}/leer`, { deCero: true });
  });

  it('la historia con sus filtros, en las dos cuentas y la del lugar', async () => {
    const { a, i } = p;
    for (const [quien, ruta] of [
      [a, `/contrato/${p.id}/historia`],
      [i, `/mi-contrato/${p.id}/historia`],
      [a, `/inmueble/${p.inmuebleId}/unidad/${p.unidadId}/historia`],
    ] as const) {
      await ver(quien, ruta, { deCero: true });
      for (const f of ['Pagos', 'Arreglos', 'Contrato', 'Servicios']) {
        await marcar(quien, f);
        anotar(quien, f);
      }
      await marcar(quien, 'Todo');
      // Cada entrada que se puede tocar abre una pantalla que existe.
      const { items } = quien.cliente.getQueryCache().getAll().map((q) => (q.state.data as { pages?: { items?: { id: string }[] }[] })?.pages?.[0]).find((x) => x?.items?.length) as { items: { id: string }[] };
      for (const e of items.slice(0, 12)) {
        await quien.abrir(ruta);
        if (!quien.porId(`entrada-${e.id}`)) continue;
        await quien.tocar(`entrada-${e.id}`);
        if (!quien.salto?.a) continue;
        await quien.seguir();
        expect(quien.dice()).not.toMatch(/No encontr|no está disponible|inesperado/);
      }
    }
    await a.abrir(`/contrato/${p.id}/historia`, { deCero: true });
    await a.tocar('Descargar en PDF').catch((e) => anotar(a, String(e).slice(0, 300)));
    anotar(a, 'pdf');
  });
});
