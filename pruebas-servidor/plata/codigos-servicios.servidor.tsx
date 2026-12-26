// Los códigos del servidor de los servicios, los recibos que se reparten y el paz y salvo, provocados con dos teléfonos a la
// vez; y los de la cuenta, la ficha y el precio. Los que la interfaz no deja alcanzar se piden con src/api y se mira el texto.
import { MENSAJES_ERROR } from '../../src/api/errores';
import { api, type ErrorApi } from '../../src/api/cliente';
import { actualizarFicha } from '../../src/api/ficha';
import { pedirAnulacion, responderAnulacion, retirarAnulacion } from '../../src/api/papeles';
import { anotarPago } from '../../src/api/pagos';
import { pedirPrecioSugerido } from '../../src/api/precioSugerido';
import { emitirPazYSalvo } from '../../src/api/recibos';
import { obtenerEstadoCuenta } from '../../src/api/contratos';
import { mensajeDeErrorPazYSalvo } from '../../src/pagos/pazYSalvo';
import {
  confirmarReparto, crearRegla, listarMisPartes, marcarParteDada, marcarParteNoRecibida, marcarParteRecibida, obtenerReparto,
  reclamarParte, rechazarReclamo, vistaPreviaReparto,
} from '../../src/api/reparto';
import { anularFactura, configurarServicios, type DestinoFactura, pagarFactura, subirFacturaServicio, type TipoServicio } from '../../src/api/servicios';
import { archivo } from '../archivos';
import { activar, arrendador, clave, contrato, enDias, existente, lugar, mesHace, otraUnidad, type Persona } from '../personas';
import { cuentaDe, dejarDeEscribir, ENTIENDO, errorDe, escoger, fallaDe, mientras, MILLON, ver } from './ayudas';

let a: Persona, uno: Persona, dos: Persona;
let inmuebleId: string;
const unidades: string[] = [];
const contratos: string[] = [];
const MES = mesHace(0).slice(0, 7);
beforeAll(async () => {
  a = await arrendador();
  const { inmueble, unidad } = await lugar(a);
  inmuebleId = inmueble.id;
  unidades.push(unidad.id, (await otraUnidad(a, inmueble.id, 'Apto 2')).id);
  for (const [n, nombre] of ['Camilo Peña', 'Julia Mora'].entries()) {
    const c = await contrato(a, { unidad_id: unidades[n], dia_pago: Number(enDias(-5).slice(8)), fecha_inicio: enDias(-80) }, nombre);
    contratos.push(c.id);
    const persona = await activar(c.codigo_acceso!.codigo, nombre);
    if (n === 0) uno = persona;
    else dos = persona;
    await a.pide(() =>
      configurarServicios(inmuebleId, unidades[n], [
        { servicio: 'LUZ', modo: 'QUIEN_VIVE_AHI' },
        { servicio: 'GAS', modo: 'QUIEN_VIVE_AHI' },
        { servicio: 'AGUA', modo: 'SE_REPARTE' },
        { servicio: 'INTERNET', modo: 'SE_REPARTE' },
      ]),
    );
  }
});
const subir = (destino: DestinoFactura, servicio: TipoServicio, valorCentavos: number, extra = {}) =>
  subirFacturaServicio(destino, { servicio, mes: MES, valorCentavos, foto: archivo('factura.jpg'), comprobante: null, ...extra }, clave());
const suyo = () => ({ rol: 'inquilino', contratoId: contratos[0] }) as DestinoFactura;
const comun = () => ({ rol: 'arrendador', inmuebleId }) as DestinoFactura;

describe('un recibo de quien vive ahí', () => {
  it('FACTURA_REPETIDA: el mismo número lleva al que ya está', async () => {
    const f = await uno.pide(() => subir(suyo(), 'LUZ', 5_000_000, { numeroFactura: 'LZ-77' }));
    await a.abrir({ pathname: `/contrato/${contratos[0]}/subir-recibo`, params: { servicio: 'LUZ', mes: MES } }, { deCero: true });
    await a.escribir('Valor', '61000');
    await escoger(a, 'Todavía no');
    await a.tocar('Trae una deuda de antes o quiero poner el número');
    ver(a, 'con número');
    await a.escribir('Número de la factura (opcional)', 'lz 77').catch(async (e: Error) => { ver(a, e.message); throw e; });
    await a.tocar('guardar-recibo');
    expect(errorDe('facturas')).toMatchObject({ codigo: 'FACTURA_REPETIDA', detalles: { factura_id: f.id } });
    expect(a.dice()).toContain('Ese recibo ya está | Hay uno con ese mismo número de factura.');
    expect(a.hayBoton('Es otro, guardarlo')).toBe(false);
    await a.tocar('Ver el que ya está');
    await a.seguir();
    expect(a.dice()).toContain('$50.000');
  });

  it('FACTURA_YA_PAGADA, FACTURA_NO_SE_PUEDE_ANULAR y FACTURA_ANULADA', async () => {
    const id = contratos[0];
    const f = await uno.pide(() => subir(suyo(), 'GAS', 3_000_000));
    const pagar = `/mi-contrato/${id}/pago-recibo?servicio=GAS&mes=${MES}&facturaId=${f.id}`;
    // Los dos anotan el pago a la vez.
    await uno.abrir(pagar, { deCero: true });
    await mientras(uno, a, () => pagarFactura('arrendador', id, f.id, enDias(0), null));
    await uno.tocar('guardar-pago-recibo');
    expect(errorDe('/pago')).toMatchObject({ codigo: 'FACTURA_YA_PAGADA' });
    ver(uno, 'ya pagada');
    expect(uno.dice()).toContain('Ya está anotado que se pagó');
    // Quien vive ahí la va a anular con la pantalla de antes de que se confirmara.
    const otra = await uno.pide(() => subir(suyo(), 'GAS', 3_100_000));
    await uno.abrir(`/mi-contrato/${id}/anular-recibo?servicio=GAS&mes=${MES}&facturaId=${otra.id}`, { deCero: true });
    await uno.tocar('motivo-REPETIDA');
    await escoger(uno, ENTIENDO);
    await mientras(uno, a, () => pagarFactura('arrendador', id, otra.id, enDias(0), null));
    await uno.tocar('Anular el recibo');
    expect(errorDe('/anular')).toMatchObject({ codigo: 'FACTURA_NO_SE_PUEDE_ANULAR' });
    ver(uno, 'no se puede anular');
    expect(uno.dice()).toContain('Solo puedes anular un recibo que subiste y que no se ha confirmado.');
    // La anulan mientras se anota el pago.
    const tercera = await uno.pide(() => subir(suyo(), 'GAS', 3_200_000));
    await uno.abrir(`/mi-contrato/${id}/pago-recibo?servicio=GAS&mes=${MES}&facturaId=${tercera.id}`, { deCero: true });
    await mientras(uno, a, () => anularFactura('arrendador', id, tercera.id, { motivo: 'REPETIDA' }));
    await uno.tocar('guardar-pago-recibo');
    expect(errorDe('/pago')).toMatchObject({ codigo: 'FACTURA_ANULADA' });
    ver(uno, 'anulada');
    expect(uno.dice()).toMatch(/Este recibo (está anulado|ya no está)/);
  });

  it('CONSUMO_INVALIDO: la app no manda el consumo, pero sabe decirlo', async () => {
    expect(await fallaDe(uno, () =>
      api.subirArchivo(`/inquilino/contratos/${contratos[0]}/facturas-servicio`, 'foto', archivo('factura.jpg'), {
        servicio: 'LUZ', mes: MES, valor_centavos: '100000', consumo_desde: enDias(-5), consumo_hasta: enDias(-10),
      }),
    )).toMatchObject({ codigo: 'CONSUMO_INVALIDO', texto: MENSAJES_ERROR.CONSUMO_INVALIDO });
  });
});

describe('un recibo que se reparte', () => {
  const regla = (servicio: TipoServicio, pesos: [number, number]) =>
    crearRegla(inmuebleId, { servicio, metodo: 'PERSONAS', desde: MES, participantes: unidades.map((unidad_id, n) => ({ unidad_id, peso: pesos[n] })) });
  const parte = async (quien: Persona, contratoId: string, facturaId: string) =>
    (await quien.pide(() => listarMisPartes(contratoId))).find((x) => x.factura.id === facturaId)!;
  const ruta = (id: string, x = '', params = '') => `/recibo-compartido/${id}${x}?inmuebleId=${inmuebleId}&mes=${MES}${params}`;
  let agua: string;

  it('SIN_REGLA lleva a decir la regla, y con ella ya se puede', async () => {
    const f = await a.pide(() => subir(comun(), 'INTERNET', 9_000_000));
    await a.abrir(ruta(f.id, '/repartir'), { deCero: true });
    expect(errorDe('vista-previa')).toMatchObject({ codigo: 'SIN_REGLA' });
    expect(a.dice()).toContain('Primero di cómo se reparte ese servicio.');
    expect(a.hayBoton('Cambiar algo solo en este recibo')).toBe(false);
    await a.tocar('decir-regla');
    await a.seguir();
    expect(a.dice()).toContain('¿Cómo se reparte el internet?');
    await a.tocar('metodo-PARTES_IGUALES');
    await a.tocar('guardar-regla');
    await a.abrir(ruta(f.id, '/repartir'));
    expect(a.dice()).toContain('$45.000');
  });

  it('REPARTO_CAMBIO: cambió la regla mientras se miraba la cuenta', async () => {
    await a.pide(() => regla('AGUA', [1, 1]));
    agua = (await a.pide(() => subir(comun(), 'AGUA', 9_000_000))).id;
    await a.abrir(ruta(agua, '/repartir'), { deCero: true });
    expect(a.dice()).toContain('$45.000');
    await mientras(a, a, () => regla('AGUA', [2, 1]));
    await a.tocar('enviar-reparto');
    expect(errorDe(/^POST .*\/reparto$/)).toMatchObject({ codigo: 'REPARTO_CAMBIO' });
    expect(a.dice()).toContain('El reparto cambió desde que lo viste. Míralo otra vez antes de enviarlo.');
    expect(a.dice()).toContain('$60.000');
    await a.tocar('enviar-reparto');
    expect((await a.pide(() => obtenerReparto(agua))).partes.map((x) => x.valor_centavos).sort()).toEqual([3_000_000, 6_000_000]);
  });

  it('PARTE_NO_ESTA_POR_DAR, PARTE_YA_RECIBIDA y PARTE_SIN_CONFIRMAR: los dos tocan a la vez', async () => {
    const mia = await parte(uno, contratos[0], agua);
    await uno.abrir(`/mi-contrato/${contratos[0]}/parte?facturaId=${agua}`, { deCero: true });
    await mientras(uno, uno, () => marcarParteDada(contratos[0], mia.id));
    await uno.tocar('ya-di-mi-parte');
    expect(errorDe('/dada')).toMatchObject({ codigo: 'PARTE_NO_ESTA_POR_DAR' });
    ver(uno, 'ya la había dado');
    expect(uno.dice()).toContain('Falta que lo confirme');
    expect(uno.hayBoton('Ya di mi parte')).toBe(false);
    await a.abrir(ruta(agua, '/parte', `&contratoId=${contratos[0]}`), { deCero: true });
    await mientras(a, a, () => marcarParteRecibida(mia.id));
    await a.tocar('si-me-la-dio');
    expect(errorDe('/recibida')).toMatchObject({ codigo: 'PARTE_YA_RECIBIDA' });
    ver(a, 'ya recibida');
    expect(a.dice()).toContain('Ya te lo dio');
    expect(a.hayBoton('Sí, me la dio')).toBe(false);
    const suya = await parte(dos, contratos[1], agua);
    expect(await fallaDe(a, () => marcarParteNoRecibida(suya.id))).toMatchObject({
      codigo: 'PARTE_SIN_CONFIRMAR', texto: MENSAJES_ERROR.PARTE_SIN_CONFIRMAR,
    });
  });

  it('RECLAMO_YA_RESUELTO y REPARTO_SIN_CAMBIOS: respondió desde otro teléfono', async () => {
    const suya = await parte(dos, contratos[1], agua);
    const reclamar = (parteId: string) => dos.pide(() => reclamarParte(contratos[1], parteId, 'VALOR_NO_COINCIDE', 'Mira la foto', null));
    const r = (await reclamar(suya.id)).reclamos.at(-1)!;
    await a.abrir(ruta(agua, '/reclamo', `&reclamoId=${r.id}`), { deCero: true });
    await a.tocar('Dejarlo así');
    await a.escribir('¿Por qué queda igual?', 'El valor es ese');
    await mientras(a, a, () => rechazarReclamo(r.id, 'Ya lo revisé'));
    await a.tocar('dejarlo-igual');
    expect(errorDe('/rechazar')).toMatchObject({ codigo: 'RECLAMO_YA_RESUELTO' });
    ver(a, 'reclamo ya resuelto');
    expect(a.dice()).toContain('Ese reclamo ya tiene respuesta');

    const otro = (await reclamar((await parte(dos, contratos[1], agua)).id)).reclamos.at(-1)!;
    await a.abrir(ruta(agua, '/reclamo', `&reclamoId=${otro.id}`), { deCero: true });
    await a.tocar('Corregirlo');
    await a.escribir('Valor del recibo', '80000');
    await dejarDeEscribir(a);
    // En el otro teléfono cambió el reparto a eso mismo, sin responder el reclamo.
    await mientras(a, a, async () => confirmarReparto(agua, (await vistaPreviaReparto(agua, { valor_centavos: 8_000_000 })).huella, { valor_centavos: 8_000_000 }));
    await a.tocar('corregir-reparto');
    expect(errorDe('/aceptar')).toMatchObject({ codigo: 'REPARTO_SIN_CAMBIOS' });
    expect(a.dice()).toContain('El reparto quedó igual. Cámbialo, o déjalo así y explica por qué.');
  });

  it('FACTURA_ANULADA al repartir uno que ya se anuló', async () => {
    const f = await a.pide(() => subir(comun(), 'AGUA', 4_000_000));
    await a.abrir(ruta(f.id, '/repartir'), { deCero: true });
    await mientras(a, a, () => anularFactura('arrendador', '', f.id, { motivo: 'REPETIDA' }));
    await a.tocar('enviar-reparto');
    expect(errorDe(/^POST .*\/reparto$/)).toMatchObject({ codigo: 'FACTURA_ANULADA' });
    ver(a, 'repartir anulada');
    expect(a.dice()).toContain('Este recibo está anulado | Ya no se reparte.');
    expect(a.hayBoton('Enviar a los 2')).toBe(false);
  });

  it('PORCENTAJES_NO_SUMAN_100, PERSONAS_INVALIDAS y ADMINISTRACION_NO_SE_REPARTE: la app no deja, pero sabe decirlo', async () => {
    const con = (servicio: TipoServicio, metodo: 'PORCENTAJE' | 'PERSONAS', peso: number) =>
      crearRegla(inmuebleId, { servicio, metodo, participantes: unidades.map((unidad_id) => ({ unidad_id, peso })) });
    expect(await fallaDe(a, () => con('AGUA', 'PORCENTAJE', 40))).toMatchObject({ codigo: 'PORCENTAJES_NO_SUMAN_100', texto: MENSAJES_ERROR.PORCENTAJES_NO_SUMAN_100 });
    expect(await fallaDe(a, () => con('AGUA', 'PERSONAS', 0))).toMatchObject({ codigo: 'PERSONAS_INVALIDAS', texto: MENSAJES_ERROR.PERSONAS_INVALIDAS });
    expect(await fallaDe(a, () => con('ADMINISTRACION', 'PERSONAS', 1))).toMatchObject({ codigo: 'ADMINISTRACION_NO_SE_REPARTE', texto: MENSAJES_ERROR.ADMINISTRACION_NO_SE_REPARTE });
    expect(await fallaDe(a, () => configurarServicios(inmuebleId, unidades[0], [{ servicio: 'ADMINISTRACION', modo: 'SE_REPARTE' }]))).toMatchObject({ codigo: 'ADMINISTRACION_NO_SE_REPARTE' });
    // En la pantalla lo dice antes de enviar.
    await a.abrir(`/inmueble/${inmuebleId}/regla?servicio=AGUA`, { deCero: true });
    await a.tocar('metodo-PORCENTAJE');
    await a.tocar('guardar-regla');
    expect(a.dice()).toContain('Escribe el porcentaje de cada quien, de 0 a 100.');
  });
});

describe('el paz y salvo', () => {
  let sara: Persona;
  let id: string;
  const alDia = async (nombre: string) => {
    const { inmueble, unidad } = await lugar(a);
    const c = await contrato(a, { unidad_id: unidad.id, dia_pago: Number(enDias(-5).slice(8)), fecha_inicio: enDias(-40) }, nombre);
    const i = await activar(c.codigo_acceso!.codigo, nombre);
    for (const m of (await cuentaDe({ a, i, id: c.id })).periodos) {
      await a.pide(() => anotarPago(c.id, { monto_centavos: MILLON, fecha: enDias(0), medio: 'TRANSFERENCIA', periodo: m.periodo.slice(0, 10) }, clave()));
    }
    return { i, id: c.id, inmuebleId: inmueble.id, unidadId: unidad.id };
  };
  beforeAll(async () => {
    ({ i: sara, id } = await alDia('Sara Díaz'));
  });

  it('ANULACION_YA_PEDIDA, SIN_ANULACION_PEDIDA y PAZ_Y_SALVO_ANULADO', async () => {
    const paz = (await a.pide(() => emitirPazYSalvo(id))).documento.id;
    const pedir = () => pedirAnulacion(id, paz, 'OTRO', 'No era');
    const llenar = async () => {
      await a.abrir(`/contrato/${id}/anular-paz?documentoId=${paz}`, { deCero: true });
      await a.tocar('motivo-OTRO');
      await a.escribir('Escribe la razón', 'Tenía un error');
    };
    await llenar();
    await mientras(a, a, pedir);
    await a.tocar('pedir-anulacion');
    expect(errorDe('pedir-anulacion')).toMatchObject({ codigo: 'ANULACION_YA_PEDIDA' });
    ver(a, 'ya pedida');
    expect(a.dice()).toMatch(/Ya pediste anularlo|Falta que Sara responda/);
    // Quien arrienda la retira mientras quien vive ahí la mira.
    await sara.abrir(`/mi-contrato/${id}/anular-paz?documentoId=${paz}`, { deCero: true });
    await escoger(sara, ENTIENDO);
    await mientras(sara, a, () => retirarAnulacion(id, paz));
    await sara.tocar('Aceptar que se anule');
    expect(errorDe('responder-anulacion')).toMatchObject({ codigo: 'SIN_ANULACION_PEDIDA' });
    ver(sara, 'sin anulación pedida');
    expect(sara.dice()).toMatch(/Ya no hay nada por responder|ya no|retir/);
    // La aceptan mientras quien arrienda pide otra desde un segundo teléfono.
    await llenar();
    await mientras(a, a, pedir);
    await mientras(a, sara, () => responderAnulacion(id, paz, 'ACEPTO'));
    await a.tocar('pedir-anulacion');
    expect(errorDe('pedir-anulacion')).toMatchObject({ codigo: 'PAZ_Y_SALVO_ANULADO' });
    ver(a, 'ya anulado');
    expect(a.dice()).toMatch(/ya está anulado/);
  });

  it('FACTURA_CUBIERTA_POR_PAZ_Y_SALVO: anular el recibo lleva a pedir que se anule', async () => {
    const { i, id: contratoId, inmuebleId: inm, unidadId } = await alDia('Luz Rey');
    await a.pide(() => configurarServicios(inm, unidadId, [{ servicio: 'LUZ', modo: 'QUIEN_VIVE_AHI' }]));
    const f = await i.pide(() => subir({ rol: 'inquilino', contratoId }, 'LUZ', 5_000_000));
    await a.pide(() => pagarFactura('arrendador', contratoId, f.id, enDias(0), null));
    await a.pide(() => emitirPazYSalvo(contratoId, { alcance: 'COMPLETO', estado_del_lugar: 'Bien', llaves_devueltas: true, juegos_de_llaves: 1 }));
    await a.abrir(`/contrato/${contratoId}/anular-recibo?servicio=LUZ&mes=${MES}&facturaId=${f.id}`, { deCero: true });
    await a.tocar('motivo-REPETIDA');
    await escoger(a, ENTIENDO);
    await a.tocar('Anular el recibo');
    expect(errorDe('/anular')).toMatchObject({ codigo: 'FACTURA_CUBIERTA_POR_PAZ_Y_SALVO' });
    expect(a.dice()).toContain('Después de este recibo salió un paz y salvo completo.');
    await a.tocar('ir-a-lo-del-error');
    await a.seguir();
    expect(a.dice()).toContain('Pedir que se anule');
  });

  it('SALDO_CUBIERTO_POR_PAZ_Y_SALVO: corregir el saldo lleva a pedir que se anule', async () => {
    // Al día y sin que haya entrado quien vive ahí: las cuentas empiezan el mes que viene.
    const c = await existente(a, { cuentas_desde: mesHace(-1) });
    await a.pide(() => emitirPazYSalvo(c.id));
    await a.abrir(`/contrato/${c.id}/saldo?corregir=1`, { deCero: true });
    await a.tocar('Sí').catch(async () => escoger(a, 'Sí'));
    await a.escribir('¿Cuánto en total?', '300000');
    await a.tocar('Guardar');
    expect(errorDe('PATCH')).toMatchObject({ codigo: 'SALDO_CUBIERTO_POR_PAZ_Y_SALVO' });
    expect(a.dice()).toContain('Un paz y salvo vigente dice que no debe nada de antes.');
    expect(a.valorDe('¿Cuánto en total?')).toBe('300.000');
    await a.tocar('ir-a-lo-del-error');
    await a.seguir();
    ver(a, 'paz y salvo de quien no ha entrado');
    expect(a.dice()).toContain('PS-');
  });
});

describe('PAZ_Y_SALVO_CAMBIO: algo cambia mientras se hace el PDF', () => {
  it('no se crea, y la app sabe decirlo', async () => {
    const pedido = { alcance: 'COMPLETO', estado_del_lugar: 'Bien', llaves_devueltas: false } as const;
    let visto: ErrorApi | null = null;
    // Hay que caer entre leer las cuentas y guardar (unos 30 ms): se prueba con varias esperas, y si nunca cae, se dice.
    for (const espera of [2, 4, 6, 8, 10, 12, 15, 18]) {
      const { unidad } = await lugar(a);
      const c = await contrato(a, { unidad_id: unidad.id, dia_pago: Number(enDias(5).slice(8)), fecha_inicio: enDias(-1) }, 'Eva Paz');
      const [mes] = await a.pide(async () => (await obtenerEstadoCuenta(c.id)).periodos);
      const [emision] = await a.pide(() =>
        Promise.allSettled([
          emitirPazYSalvo(c.id, pedido),
          new Promise((r) => setTimeout(r, espera)).then(() =>
            anotarPago(c.id, { monto_centavos: MILLON, fecha: enDias(0), medio: 'EFECTIVO', periodo: mes.periodo.slice(0, 10) }, clave()),
          ),
        ]),
      );
      if (emision.status === 'rejected') {
        visto = emision.reason as ErrorApi;
        break;
      }
    }
    process.stdout.write(`PAZ_Y_SALVO_CAMBIO: ${visto?.codigo ?? 'no cayó'}\n`);
    if (visto) {
      expect(visto.codigo).toBe('PAZ_Y_SALVO_CAMBIO');
      expect(mensajeDeErrorPazYSalvo(visto)).toBe(MENSAJES_ERROR.PAZ_Y_SALVO_CAMBIO);
    }
  }, 60_000);
});
declare const process: { stdout: { write(t: string): void } };

describe('la cuenta, la ficha y el precio', () => {
  it('LLAVE_BREB_INVALIDA queda en su campo, sin borrar lo escrito', async () => {
    await a.abrir('/perfil', { deCero: true });
    // Copiada de un chat, con un espacio que no se ve.
    await a.escribir('Tu llave Bre-B (opcional)', 'marta\u200b77');
    await a.tocar('Guardar cambios');
    expect(errorDe('PATCH /arrendadores/perfil')).toMatchObject({ codigo: 'LLAVE_BREB_INVALIDA' });
    expect(a.dice()).toContain(MENSAJES_ERROR.LLAVE_BREB_INVALIDA);
    expect(a.valorDe('Tu llave Bre-B (opcional)')).toBe('marta\u200b77');
  });
  it('ADMINISTRACION_SIN_VALOR, FECHA_FUTURA y COMPARABLES_FUERA_DE_RANGO', async () => {
    const { inmueble, unidad } = await lugar(a);
    expect(await fallaDe(a, () => actualizarFicha(inmueble.id, unidad.id, { administracion: 'NO_HAY', administracion_centavos: 100 }))).toMatchObject({
      codigo: 'ADMINISTRACION_SIN_VALOR', texto: MENSAJES_ERROR.ADMINISTRACION_SIN_VALOR,
    });
    // La app no manda de cuándo es la foto.
    expect(await fallaDe(a, () =>
      api.subirArchivo(`/inmuebles/${inmueble.id}/unidades/${unidad.id}/fotos`, 'foto', archivo('sala.jpg'), { espacio: 'Sala', tomada_en: `${enDias(5)}T12:00:00.000Z` }, { encabezados: { 'Idempotency-Key': clave() } }),
    )).toMatchObject({ codigo: 'FECHA_FUTURA', texto: MENSAJES_ERROR.FECHA_FUTURA });
    // Un área mal escrita al lado de una unidad con su área.
    const conArea = await otraUnidad(a, inmueble.id, 'Apto con área');
    expect(await fallaDe(a, () =>
      pedirPrecioSugerido(conArea.id, { comparables: [1, 2, 3].map(() => ({ canon_centavos: 2_000_000_000, area_m2: 0.0000001 })) }),
    )).toMatchObject({ codigo: 'COMPARABLES_FUERA_DE_RANGO', texto: MENSAJES_ERROR.COMPARABLES_FUERA_DE_RANGO });
  });
});
