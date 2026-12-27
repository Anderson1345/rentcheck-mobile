// Los errores de arreglos, entregas, ficha, archivos, claves repetidas y «Mi arriendo», provocados de verdad.
import { aceptarActa, agregarFotoPropia, enviarActa, guardarActa, listarActas, obtenerActa, rutaActaPdf } from '../../src/api/entrega';
import { mensajeDeErrorEnvio, mensajeDeErrorEstadoSolicitud, mensajeDeErrorFoto, mensajeDeErrorInmueble } from '../../src/api/errores';
import { subirFotoFicha } from '../../src/api/ficha';
import { eliminarInmueble, eliminarUnidad } from '../../src/api/inmuebles';
import { subirFotoInventario } from '../../src/api/inventario';
import { agregarSeguimiento, cambiarArreglo, cambiarEstadoSolicitud, crearSolicitud, listarMisSolicitudes, obtenerMiSolicitud, responderArreglo } from '../../src/api/mantenimiento';
import { anotarDano, anotarPagoPropio, crearMiArriendo, invitar, obtenerMiArriendo } from '../../src/api/miArriendo';
import { configurarServicios, subirFacturaServicio } from '../../src/api/servicios';
import { archivo, elegir, uriDe } from '../archivos';
import { arrendador, clave, enDias, inquilino, lugar, mesHace, pareja, type Pareja, type Persona } from '../personas';
import { red } from '../red';
import { anotar, anotarTexto, contestar, marcar, mientras, ponerFecha, sql, vuelveLaSenal } from './comun';

const codigo = () => (red.peticiones.filter((x) => x.metodo !== 'GET').at(-1)?.respuesta as { codigo?: string } | undefined)?.codigo;
async function choca(quien: Persona, boton: string, esperado: string, dice: string | RegExp) {
  await quien.tocar(boton);
  anotar(quien, esperado);
  expect(codigo()).toBe(esperado);
  if (typeof dice === 'string') expect(quien.dice()).toContain(dice);
  else expect(quien.dice()).toMatch(dice);
}
async function rechaza(quien: Persona, haz: () => Promise<unknown>, esperado: string, dice: string | RegExp, texto: (e: unknown) => string = mensajeDeErrorEnvio) {
  const falla = await quien.pide(haz).then(() => null, (e: unknown) => e);
  anotarTexto(esperado, `${(falla as { mensaje?: string })?.mensaje} → ${texto(falla)}`);
  expect(falla).toMatchObject({ codigo: esperado });
  expect(texto(falla)).toMatch(dice);
}
const columnas = (tabla: string) =>
  sql(`select string_agg(quote_ident(column_name), ', ' order by ordinal_position) from information_schema.columns where table_name = '${tabla}' and column_name <> 'id'`).trim();
/** Copia una fila tantas veces, con otra llave. */
const copiar = (tabla: string, cual: string, veces: number) => {
  const c = columnas(tabla);
  sql(`insert into "${tabla}" (id, ${c}) select gen_random_uuid(), s.* from (select ${c} from "${tabla}" where ${cual} limit 1) s, generate_series(1, ${veces})`);
};

let p: Pareja;
const pide = (descripcion = 'Gotea la llave') =>
  p.i.pide(() => crearSolicitud({ unidadId: p.unidadId, descripcion, urgencia: 'MEDIO', adjunto: null, claveIdempotencia: clave() }));
beforeAll(async () => {
  p = await pareja({ fecha_inicio: enDias(-20), fecha_fin: enDias(345) });
});

describe('arreglos', () => {
  it('otro celular ya lo terminó: la visita ya no se cambia y el estado tampoco', async () => {
    const { a } = p;
    const { id } = await pide();
    await a.abrir(`/mantenimiento/${id}/datos`, { deCero: true });
    await ponerFecha(a, 'El día (opcional)', enDias(3));
    await mientras(a, a, () => cambiarEstadoSolicitud(id, 'RESUELTO'));
    await choca(a, 'Guardar', 'ARREGLO_RESUELTO', 'El arreglo ya quedó listo: la visita ya no se cambia.');
    await rechaza(a, () => cambiarEstadoSolicitud(id, 'EN_PROCESO'), 'TRANSICION_INVALIDA', /ya cambió de estado/, mensajeDeErrorEstadoSolicitud);
    await rechaza(a, () => cambiarArreglo(id, { visita_en: enDias(-3) } as never), 'VISITA_PASADA', /ya pasó/);
    const otro = await pide('Se cayó la cortina');
    await rechaza(a, () => cambiarArreglo(otro.id, { visita_franja: 'MANANA' } as never), 'VISITA_SIN_DIA', /Escoge primero el día/);
  });

  it('responder dos veces, y antes de que esté listo', async () => {
    const { a, i } = p;
    const { id } = await pide('No prende el horno');
    await rechaza(i, () => responderArreglo(id, 'QUEDO_BIEN'), 'ARREGLO_NO_RESUELTO', /Todavía no han dicho/);
    await a.pide(() => cambiarEstadoSolicitud(id, 'RESUELTO'));
    await i.abrir(`/solicitud/${id}`, { deCero: true });
    await mientras(i, i, () => responderArreglo(id, 'QUEDO_BIEN'));
    await choca(i, 'quedo-bien', 'ARREGLO_CERRADO', /quedó bien|se cerró/);
    await rechaza(i, () => responderArreglo(id, 'SIGUE_DANADO', '', null), 'SEGUIMIENTO_INCOMPLETO', /Escribe algo o pon una foto/);
  });

  it('decir que sigue dañado con la respuesta perdida: llegó, y la app no dice lo contrario', async () => {
    const { a, i } = p;
    const { id } = await pide('Se tapó el sifón');
    await a.pide(() => cambiarEstadoSolicitud(id, 'RESUELTO'));
    await i.abrir(`/solicitud/${id}/sigue`, { deCero: true });
    await i.escribir('Cuenta qué pasa', 'Volvió a taparse');
    red.cortarDespues('/respuesta');
    await i.tocar('Decírselo a Marta');
    anotar(i, 'sigue cortado');
    await vuelveLaSenal(i);
    if (i.hayBoton('Decírselo a Marta')) await i.tocar('Decírselo a Marta');
    anotar(i, 'sigue otra vez');
    expect(i.dice()).not.toContain('Todavía no han dicho que el arreglo quedó listo');
    expect(i.salto?.como).toBe('back');
    expect((await i.pide(() => obtenerMiSolicitud(id))).seguimientos?.filter((s) => s.texto === 'Volvió a taparse')).toHaveLength(1);
  });

  it('demasiadas notas', async () => {
    const { a } = p;
    const { id } = await pide('Se dañó la chapa');
    await a.pide(() => agregarSeguimiento('arrendador', id, { tipo: 'NOTA', texto: 'Una', archivo: null }, clave()));
    copiar('SeguimientoArreglo', `solicitud_id = '${id}'`, 60);
    await a.abrir(`/mantenimiento/${id}/agregar`, { deCero: true });
    await a.escribir('¿Qué pasó?', 'Otra más');
    await choca(a, 'Guardar', 'DEMASIADOS_SEGUIMIENTOS', 'No caben más');
  });
});

describe('una misma clave', () => {
  it('el primero sigue en camino, y después de que termina queda uno', async () => {
    const { i } = p;
    await i.abrir('/nueva-solicitud', { deCero: true });
    await marcar(i, 'Agua');
    await i.escribir('Cuéntale a tu arrendador', 'Se rompió el tubo');
    red.cortarAntes('POST /solicitudes-mantenimiento');
    await i.tocar('Enviar');
    const suClave = red.ultima('POST /solicitudes-mantenimiento')!.encabezados['Idempotency-Key'];
    const quien = `(select id from "Inquilino" where correo = '${i.correo}')`;
    sql(`insert into "ClaveIdempotencia" (id, inquilino_id, endpoint, clave, huella, creado_en) values (gen_random_uuid(), ${quien}, 'POST /solicitudes-mantenimiento', '${suClave}', 'x', now() at time zone 'utc')`);
    await vuelveLaSenal(i);
    await choca(i, 'Enviar', 'SOLICITUD_EN_PROCESO', 'ya se está enviando');
    // Con otro contenido guardado bajo esa clave.
    sql(`update "ClaveIdempotencia" set recurso_id = gen_random_uuid() where clave = '${suClave}'`);
    await choca(i, 'Enviar', 'IDEMPOTENCY_KEY_REUTILIZADA', 'Revísalos y vuelve a enviar');
    await i.tocar('Enviar');
    anotar(i, 'con clave nueva');
    expect(i.dice()).toContain('Listo, ya lo pediste');
    expect((await i.pide(() => listarMisSolicitudes(p.id))).filter((s) => s.descripcion.includes('Se rompió el tubo'))).toHaveLength(1);
  });
});

describe('entregas', () => {
  it('sin cambios, ya respondida, foto ajena, sin enviar y demasiadas fotos', async () => {
    const { a, i, id } = p;
    await a.pide(async () => {
      await subirFotoInventario(id, archivo('sala.jpg'), 'ENTREGA', 'Sala');
      await guardarActa(id, 'ENTREGA', { juegos_de_llaves: 1, lectura_agua: null, lectura_luz: null, lectura_gas: null, observacion: null });
    });
    const [borrador] = await a.pide(() => listarActas('arrendador', id));
    await rechaza(a, async () => { const { api } = jest.requireActual('../../src/api/cliente'); return api.get(rutaActaPdf('arrendador', id, borrador.id)); }, 'ENTREGA_SIN_ENVIAR', /Todavía no se ha enviado/);
    await a.pide(() => enviarActa(id, 'ENTREGA'));
    await a.abrir(`/contrato/${id}/entrega?momento=ENTREGA`, { deCero: true });
    await choca(a, 'Enviar a Camilo', 'ENTREGA_SIN_CAMBIOS', 'Está igual a la que ya enviaste');
    const acta = (await a.pide(() => listarActas('arrendador', id))).find((x) => x.es_la_ultima)!;
    const ajena = (await i.pide(() => obtenerActa('inquilino', id, acta.id))).fotos[0].id;
    await rechaza(i, () => aceptarActa(id, acta.id, [{ foto_id: acta.id, texto: 'x' }] as never), 'FOTO_DE_OTRA_ENTREGA', /es de otra versión/);
    await i.pide(() => agregarFotoPropia(id, acta.id, 'Sala', archivo('bano.jpg'), clave()));
    copiar('FotoInventario', `acta_id = '${acta.id}'`, 40);
    await i.abrir(`/mi-contrato/${id}/acta?actaId=${acta.id}`, { deCero: true });
    await i.tocar(`anotar-${ajena}`);
    await i.escribir('Tu nota', 'Con una mancha');
    elegir('bano.jpg');
    await i.tocar('Tomar foto');
    anotar(i, 'DEMASIADAS_FOTOS');
    expect(codigo()).toBe('DEMASIADAS_FOTOS');
    expect(i.dice()).toContain('Ya no caben más fotos');
    await i.abrir(`/mi-contrato/${id}/acta?actaId=${acta.id}`, { deCero: true });
    await marcar(i, 'casilla-entiendo');
    await mientras(i, i, () => aceptarActa(id, acta.id, []));
    await i.tocar('boton-decision');
    anotar(i, 'ENTREGA_YA_RESPONDIDA');
    expect(codigo()).toBe('ENTREGA_YA_RESPONDIDA');
    expect(i.dice()).toMatch(/ya se respondió|Aceptaste/);
  });
});

describe('ficha, inmuebles y archivos', () => {
  it('la foto 21 no cabe', async () => {
    const { a } = p;
    const l = await lugar(a);
    await a.pide(() => subirFotoFicha(l.inmueble.id, l.unidad.id, archivo('sala.jpg') as never, 'Sala', clave()));
    copiar('FotoUnidad', `unidad_id = '${l.unidad.id}'`, 18);
    await a.abrir(`/inmueble/${l.inmueble.id}/unidad/${l.unidad.id}/fotos`, { deCero: true });
    copiar('FotoUnidad', `unidad_id = '${l.unidad.id}'`, 1);
    await a.tocar('agregar-fotos');
    await marcar(a, 'Cocina');
    elegir('cocina.jpg');
    await a.tocar('Tomar foto');
    await a.calma();
    anotar(a, 'LIMITE_DE_FOTOS');
    expect(codigo()).toBe('LIMITE_DE_FOTOS');
    expect(a.dice()).toContain('La ficha ya está llena');
    // Un inmueble con papeles o con recibos no se borra.
    const otro = await lugar(a);
    await a.pide(() => eliminarUnidad(otro.inmueble.id, otro.unidad.id));
    sql(`insert into "DocumentoInmueble" (id, inmueble_id, tipo) select gen_random_uuid(), '${otro.inmueble.id}', (enum_range(null::"TipoDocumentoInmueble"))[1]`);
    await a.abrir(`/inmueble/${otro.inmueble.id}/editar`, { deCero: true });
    anotar(a, 'inmueble sin unidades');
    await rechaza(a, () => eliminarInmueble(otro.inmueble.id), 'INMUEBLE_CON_DOCUMENTOS', /tiene documentos/, mensajeDeErrorInmueble);
    sql(`delete from "DocumentoInmueble" where inmueble_id = '${otro.inmueble.id}'`);
    const tercero = await lugar(a);
    await a.pide(() => configurarServicios(tercero.inmueble.id, tercero.unidad.id, [{ servicio: 'AGUA', modo: 'SE_REPARTE' }], enDias(0).slice(0, 7)));
    await a.pide(() =>
      subirFacturaServicio({ rol: 'arrendador', inmuebleId: tercero.inmueble.id }, { servicio: 'AGUA', mes: enDias(0).slice(0, 7), valorCentavos: 5_000_000, foto: archivo('factura.jpg'), comprobante: null }, clave()),
    );
    await a.pide(() => eliminarUnidad(tercero.inmueble.id, tercero.unidad.id));
    await a.abrir(`/inmueble/${tercero.inmueble.id}/editar`, { deCero: true });
    await a.tocar('Eliminar inmueble');
    await contestar(a, 'Eliminar');
    anotar(a, 'INMUEBLE_CON_FACTURAS');
    expect(codigo()).toBe('INMUEBLE_CON_FACTURAS');
    expect(a.dice()).toContain('tiene recibos de servicios guardados');
  });

  it('un archivo de más de 10 MB: ni sale del teléfono, y si sale el servidor lo dice', async () => {
    const { a } = p;
    const fs = jest.requireActual('node:fs');
    const ruta = uriDe('sala.jpg').replace('file://', '').replace('sala.jpg', 'enorme.jpg');
    fs.writeFileSync(ruta, Buffer.concat([fs.readFileSync(ruta.replace('enorme', 'sala')), Buffer.alloc(11 * 1024 * 1024)]));
    const enorme = { uri: `file://${ruta}`, name: 'enorme.jpg', type: 'image/jpeg' };
    const falla = await a.pide(() => subirFotoFicha(p.inmuebleId, p.unidadId, enorme as never, 'Sala', clave())).catch((e: unknown) => e);
    anotarTexto('grande, en el teléfono', mensajeDeErrorFoto(falla));
    expect(mensajeDeErrorFoto(falla)).toContain('10 MB');
    const { api } = jest.requireActual('../../src/api/cliente');
    await rechaza(a, () => api.subirArchivo(`/inmuebles/${p.inmuebleId}/unidades/${p.unidadId}/fotos`, 'foto', enorme, { espacio: 'Sala' }, { tamanoMaximo: 50 * 1024 * 1024, encabezados: { 'Idempotency-Key': clave() } }), 'CARGA_DEMASIADO_GRANDE', /10 MB/, mensajeDeErrorFoto);
    fs.rmSync(ruta);
  });
});

describe('«Mi arriendo»', () => {
  let i: Persona;
  let a: Persona;
  beforeAll(async () => {
    a = await arrendador();
    i = await inquilino('Laura Gil');
  });
  const nuevo = () => i.pide(() => crearMiArriendo({ lugar: 'La pieza', valor_centavos: 60_000_000, dia_pago: 1, desde: mesHace(5).slice(0, 7) }, clave()));
  it('muchos pagos y muchos daños', async () => {
    const { id } = await nuevo();
    const pago = await i.pide(() => anotarPagoPropio(id, { mes: mesHace(1).slice(0, 7), valor_centavos: 1_000_000, fecha: mesHace(1), medio: 'EFECTIVO' }, null, clave()));
    const dano = await i.pide(() => anotarDano(id, { que_paso: 'Se rompió la chapa' }, clave()));
    copiar('PagoPropio', `id = '${pago.id}'`, 399);
    copiar('DanoPropio', `id = '${dano.id}'`, 99);
    await i.abrir(`/mi-arriendo/${id}/pago?mes=${mesHace(1).slice(0, 7)}`, { deCero: true });
    await marcar(i, 'Efectivo');
    await choca(i, 'Guardar', 'DEMASIADOS_PAGOS', 'Ya hay muchos pagos anotados');
    await i.abrir(`/mi-arriendo/${id}/dano`, { deCero: true });
    anotar(i, 'daño');
    await i.escribir('¿Qué se dañó?', 'Otro más').catch(() => i.escribir('¿Qué pasó?', 'Otro más'));
    await choca(i, 'Guardar', 'DEMASIADOS_DANOS', 'Ya hay muchos daños');
    await i.abrir(`/mi-arriendo/${id}/danos`, { deCero: true });
    anotar(i, 'cien daños');
    sql(`delete from "PagoPropio" where arriendo_id = '${id}'; delete from "DanoPropio" where arriendo_id = '${id}'`);
  });

  it('un código inventado, y la propuesta que cambia mientras la miran', async () => {
    await a.abrir('/invitacion', { deCero: true });
    await a.escribir('El enlace o el código', 'ZZZZZZZZZZZZZZZZZZZZ');
    await a.tocar('abrir-invitacion');
    anotar(a, 'INVITACION_NO_DISPONIBLE');
    const otro = (await nuevo()).id;
    const inv = await i.pide(() => invitar(otro, { con_fotos: false, con_danos: false }));
    await a.abrir('/invitacion', { deCero: true });
    await a.escribir('El enlace o el código', inv.url.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')));
    await a.tocar('abrir-invitacion');
    expect(codigo()).toBe('INVITACION_NO_DISPONIBLE');
    expect(a.dice()).toContain('Esa invitación no abre');
    const tomar = async (celular: string) => {
      await a.abrir('/invitacion', { deCero: true });
      await a.escribir('El enlace o el código', inv.url);
      await a.tocar('abrir-invitacion');
      anotar(a, `abre ${celular}`);
      if (a.hayBoton('Corregir lo que enviaste')) await a.tocar('Corregir lo que enviaste');
      if (a.porId('seguir-invitacion')) await a.tocar('seguir-invitacion');
      if (a.hayCampo('Dirección')) {
        await a.escribir('Dirección', 'Calle 1 # 2-3');
        await a.escribir('Ciudad', 'Cali');
        await marcar(a, 'Habitación');
      }
      await a.escribir('Celular', celular);
      await a.tocar('seguir-existente');
      await marcar(a, 'De palabra');
      await a.tocar('seguir-existente');
      await a.tocar('seguir-existente');
      await a.tocar('enviar-invitacion');
      anotar(a, `propuso ${celular}`);
    };
    await tomar('3101112233');
    await i.abrir(`/mi-arriendo/${otro}/quien-arrienda`, { deCero: true });
    anotar(i, 'la propuesta');
    await marcar(i, 'casilla-entiendo');
    const cuerpo = red.ultima('/tomar')!.cuerpo as Record<string, unknown>;
    const ruta = red.ultima('/tomar')!.ruta;
    await mientras(i, a, async () => {
      const { api } = jest.requireActual('../../src/api/cliente');
      const datos = JSON.parse(JSON.stringify(cuerpo)) as { arriendo?: { canon_centavos: number }; canon_centavos?: number };
      if (datos.arriendo) datos.arriendo.canon_centavos = 65_000_000;
      else datos.canon_centavos = 65_000_000;
      await api.post(ruta, datos);
    }).catch((e) => anotarTexto('cambiar', JSON.stringify([e, cuerpo]).slice(0, 900)));
    await i.tocar('boton-decision');
    anotar(i, 'PROPUESTA_CAMBIO');
    expect(codigo()).toBe('PROPUESTA_CAMBIO');
    expect(i.dice()).toContain('$650.000');
    expect((await i.pide(() => obtenerMiArriendo(otro))).estado).toBe('ACTIVO');
  });
});
declare const Buffer: { concat(x: unknown[]): unknown; alloc(n: number): unknown };
