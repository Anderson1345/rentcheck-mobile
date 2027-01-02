// Los códigos que la pantalla no deja alcanzar (falta algo, una fecha mal) y los que llegan porque algo falló por dentro. Los
// primeros se piden con la función de src/api y se comprueba el texto; los otros, con la pantalla abierta.
import { recuperarContrasena, reenviarVerificacion, restablecerContrasena, verificarCorreo } from '../../src/api/auth';
import { api } from '../../src/api/cliente';
import { crearContrato, listarDocumentos, obtenerContrato } from '../../src/api/contratos';
import { cerrarCuenta } from '../../src/api/cuenta';
import { agregarFotoPropia, enviarActa, listarActas } from '../../src/api/entrega';
import { mensajeDeErrorAccion, mensajeDeErrorEnvio, mensajeDeErrorFoto, mensajeDeErrorInmueble } from '../../src/api/errores';
import { registrarExistente, subirContratoAportado } from '../../src/api/existente';
import { crearEntregaDesdeFicha, obtenerFicha, subirFotoFicha } from '../../src/api/ficha';
import { crearInmueble, crearUnidad } from '../../src/api/inmuebles';
import { subirFotoInventario } from '../../src/api/inventario';
import { anotarArreglo } from '../../src/api/mantenimiento';
import { crearMiArriendo, invitar } from '../../src/api/miArriendo';
import { abrirDesacuerdoPago, agregarVersionPago, anotarPago, anularPago } from '../../src/api/pagos';
import { vistaPreviaReparto } from '../../src/api/reparto';
import { subirFacturaServicio, configurarServicios } from '../../src/api/servicios';
import { archivo } from '../archivos';
import { arrendador, clave, contrato, CONTRASENA, enDias, existente, inquilino, lugar, mesHace, pareja, type Pareja, type Persona } from '../personas';
import { red } from '../red';
import { anotar, anotarTexto, carpetaDelAlmacen, carril, marcar, sql } from './comun';

const MILLON = 100_000_000;
const ultimoCodigo = () => (red.peticiones.filter((x) => x.metodo !== 'GET').at(-1)?.respuesta as { codigo?: string } | undefined)?.codigo;
async function rechaza(quien: Persona, haz: () => Promise<unknown>, codigo: string, dice: RegExp, texto: (e: unknown) => string = mensajeDeErrorEnvio) {
  const falla = await quien.pide(haz).then(() => null, (e: unknown) => e);
  anotarTexto(codigo, `${(falla as { mensaje?: string } | null)?.mensaje} → ${texto(falla)}`);
  expect(falla).toMatchObject({ codigo });
  expect(texto(falla)).toMatch(dice);
}

let p: Pareja;
beforeAll(async () => {
  p = await pareja();
});

it('inmuebles, unidades y contratos sin algo que hace falta', async () => {
  const { a } = p;
  await rechaza(a, () => crearInmueble({ direccion: 'Calle 1', ciudad: 'Cali', matricula_inmobiliaria: '1' } as never), 'ESTRATO_REQUERIDO', /indicar el estrato/, mensajeDeErrorInmueble);
  await rechaza(
    a,
    () => crearUnidad(p.inmuebleId, { nombre: 'X', tipo: 'APARTAMENTO', uso_permitido: 'RESIDENCIAL', canon_base_centavos: MILLON, acepta_mascotas: false } as never),
    'CAMPOS_RESIDENCIALES_REQUERIDOS',
    /área, habitaciones, baños y ocupantes/,
    mensajeDeErrorInmueble,
  );
  const { unidad } = await lugar(a);
  await rechaza(
    a,
    () => crearContrato({ unidad_id: unidad.id, inquilino_nuevo: { nombre: '  ', cedula: '1012345678', telefono: '3100000000' }, tipo_plantilla: 'VIVIENDA_URBANA_LEY_820', canon_centavos: MILLON, dia_pago: 5, forma_pago: 'x', datos_recaudo: 'x', fecha_inicio: enDias(0), fecha_fin: enDias(365) }),
    'INQUILINO_DATOS_INVALIDOS',
    /datos del inquilino/,
  );
  await rechaza(a, () => api.patch(`/contratos/${p.id}`, { estado: 'VENCIDO', unidad_id: unidad.id }), 'CAMPO_NO_EDITABLE', /no se puede editar/);
});

it('un arriendo que ya existe, con algo mal', async () => {
  const { a } = p;
  const nuevo = { lugar_nuevo: { nombre: 'Apto', direccion: 'Carrera 1', ciudad: 'Tunja', tipo: 'APARTAMENTO' as const } };
  const con = (datos: object) => () =>
    registrarExistente({ ...nuevo, inquilino_nuevo: { nombre: 'Laura', telefono: '3100000000' }, canon_centavos: MILLON, dia_pago: 5, fecha_inicio: enDias(-400), acuerdo: 'DE_PALABRA', cuentas_desde: mesHace(1), ...datos } as never, clave());
  const { unidad } = await lugar(a);
  await rechaza(a, con({ lugar_nuevo: undefined }), 'LUGAR_REQUERIDO', /cuál es el lugar/);
  await rechaza(a, con({ unidad_id: unidad.id }), 'LUGAR_AMBIGUO', /no las dos/);
  await rechaza(a, con({ fecha_inicio: enDias(3) }), 'FECHA_INICIO_FUTURA', /no puede ser futura/);
  await rechaza(a, con({ ultimo_aumento: enDias(-500) }), 'ULTIMO_AUMENTO_INVALIDO', /entre el día en que empezó/);
  await rechaza(a, con({ lugar_nuevo: { ...nuevo.lugar_nuevo, tipo: 'LOCAL' } }), 'FECHA_FIN_REQUERIDA', /hasta cuándo va/);
  const c = await existente(a, { acuerdo: 'ESCRITO' } as never);
  await rechaza(a, () => api.subirArchivo(`/contratos/${c.id}/contrato-aportado`, 'archivo', null, {}), 'ARCHIVO_REQUERIDO', /Falta la foto o el PDF/);
  await a.pide(() => subirContratoAportado(c.id, archivo('sala.jpg')));
  const columnas = sql(`select string_agg(quote_ident(column_name), ', ' order by ordinal_position) from information_schema.columns where table_name = 'DocumentoContrato' and column_name not in ('id', 'version', 'hash_sha256')`).trim();
  sql(`insert into "DocumentoContrato" (id, version, hash_sha256, ${columnas}) select gen_random_uuid(), 100 + n, md5(n::text), ${columnas} from "DocumentoContrato", generate_series(1, 29) n where contrato_id = '${c.id}'`);
  await rechaza(a, () => subirContratoAportado(c.id, archivo('cocina.jpg')), 'DEMASIADAS_PAGINAS', /Ya no caben más archivos/);
});

it('arreglos y pagos con algo mal', async () => {
  const { a, i } = p;
  await rechaza(a, () => anotarArreglo(p.id, { descripcion: 'x', urgencia: 'BAJO', pedida_por: 'ARRENDADOR', pedida_el: enDias(-1), resuelta_el: enDias(-5) } as never, clave()), 'FECHAS_INVALIDAS', /Revisa las fechas/);
  await rechaza(a, () => anotarPago(p.id, { periodo: mesHace(1), monto_centavos: MILLON, fecha: enDias(-300), medio: 'EFECTIVO' } as never, clave()), 'FECHA_REPORTADA_ANTERIOR_A_INICIO', /anterior al inicio/);
  const pago = await a.pide(() => anotarPago(p.id, { periodo: mesHace(1), monto_centavos: MILLON, fecha: enDias(-1), medio: 'EFECTIVO' } as never, clave()));
  await rechaza(a, () => anularPago(pago.id, { motivo: 'OTRO' } as never), 'MENSAJE_REQUERIDO', /Escribe un mensaje/);
  await a.pide(() => anularPago(pago.id, { motivo: 'PAGO_REPETIDO' } as never));
  await i.pide(() => abrirDesacuerdoPago(pago.id, 'Sí lo pagué'));
  await rechaza(i, () => agregarVersionPago('inquilino', pago.id, '', null), 'VERSION_VACIA', /Escribe algo o pon una foto/);
});

it('un reparto a medias y la hoja para la empresa de un local', async () => {
  const { a } = p;
  const mes = enDias(0).slice(0, 7);
  await a.pide(() => configurarServicios(p.inmuebleId, p.unidadId, [{ servicio: 'AGUA', modo: 'SE_REPARTE' }], mes));
  const factura = (await a.pide(() =>
    subirFacturaServicio({ rol: 'arrendador', inmuebleId: p.inmuebleId }, { servicio: 'AGUA', mes, valorCentavos: 5_000_000, foto: archivo('factura.jpg'), comprobante: null }, clave()),
  )) as { id: string };
  await rechaza(a, () => vistaPreviaReparto(factura.id, { metodo: 'PARTES_IGUALES' } as never), 'AJUSTE_INCOMPLETO', /cómo se reparte y entre quiénes/);
  const local = await existente(a, { lugar_nuevo: { nombre: 'Local 1', direccion: 'Calle 9', ciudad: 'Tunja', tipo: 'LOCAL' }, fecha_fin: enDias(200) } as never);
  await rechaza(a, () => api.get(`/contratos/${local.id}/hoja-empresa/pdf`), 'SOLO_VIVIENDA', /solo para arriendos de vivienda/);
  // La pantalla no la ofrece, y si se llega igual lo dice.
  await a.abrir(`/contrato/${local.id}/papeles`, { deCero: true });
  anotar(a, 'papeles de un local');
  expect(a.dice()).not.toContain('Hoja para la empresa');
});

it('una entrega sin nada y una foto que no llegó', async () => {
  const { a, i } = p;
  await rechaza(a, () => enviarActa(p.id, 'ENTREGA'), 'ENTREGA_VACIA', /al menos una foto/);
  await a.pide(() => subirFotoInventario(p.id, archivo('sala.jpg'), 'ENTREGA', 'Sala'));
  await a.pide(() => enviarActa(p.id, 'ENTREGA'));
  const [acta] = await i.pide(() => listarActas('inquilino', p.id));
  await rechaza(i, () => agregarFotoPropia(p.id, acta.id, 'Sala', null as never, clave()), 'FALTA_LA_FOTO', /Falta la foto|No se recibió la foto/, mensajeDeErrorFoto);
});

it('las fotos de la ficha que no se pudieron copiar: no queda ninguna y lo dice', async () => {
  const a = await arrendador();
  const { inmueble, unidad } = await lugar(a);
  await a.pide(() => subirFotoFicha(inmueble.id, unidad.id, archivo('sala.jpg') as never, 'Sala', clave()));
  const c = await contrato(a, { unidad_id: unidad.id });
  const { fotos } = await a.pide(() => obtenerFicha(inmueble.id, unidad.id));
  sql(`update "FotoUnidad" set ruta = ruta || '-perdida' where unidad_id = '${unidad.id}'`);
  await rechaza(a, () => crearEntregaDesdeFicha(c.id, fotos.map((f) => f.id)), 'FOTOS_SIN_COPIAR', /no quedó ninguna/);
  await a.abrir(`/contrato/${c.id}/inventario`, { deCero: true });
  anotar(a, 'con fotos en la ficha');
});

describe('la cuenta', () => {
  it('sin correo activo: recuperar, verificar y la contraseña de otra persona', async () => {
    const i = await inquilino();
    await rechaza(i, () => recuperarContrasena(i.correo), 'CORREO_NO_DISPONIBLE', /no está disponible por ahora/);
    await rechaza(i, () => reenviarVerificacion(i.correo), 'CORREO_NO_DISPONIBLE', /no está disponible/);
    await rechaza(i, () => cerrarCuenta('otra1234'), 'CONTRASENA_INCORRECTA', /no es tu contraseña/);
    await rechaza(i, () => api.patch('/inquilino/perfil', { cedula: '1' }), 'CAMPO_NO_EDITABLE', /no se puede editar/);
    for (const haz of [() => verificarCorreo(i.correo, '123456'), () => restablecerContrasena({ correo: i.correo, codigo: '123456', nueva_contrasena: 'nueva1234' })]) {
      const falla = await i.pide(haz as () => Promise<unknown>).then(() => null, (e: unknown) => e as { codigo: string });
      anotarTexto('código de correo', `${falla?.codigo} → ${mensajeDeErrorAccion(falla)}`);
      expect(['CODIGO_INVALIDO', 'CORREO_NO_DISPONIBLE']).toContain(falla?.codigo);
    }
  });

  it('los documentos que faltan no se pueden hacer: la cuenta sigue abierta y lo dice', async () => {
    const a = await arrendador();
    const c = await contrato(a);
    // Le falta un papel, y los lugares donde se guardaría ya están ocupados.
    sql(`update "Contrato" set estado = 'VENCIDO', pdf_contrato_ruta = null where id = '${c.id}'`);
    const [{ tipo }] = await a.pide(() => listarDocumentos(c.id));
    for (let v = 2; v < 14; v += 1) {
      const r = await red.pedir(`https://nube-${carril()}.supabase.co/storage/v1/object/pruebas/${carpetaDelAlmacen()}/contratos/${c.id}/v${v}-${tipo}.pdf`, { method: 'POST', headers: { 'content-type': 'application/pdf' }, body: new Uint8Array([1]) as never });
      expect(r.status).toBe(200);
    }
    await a.abrir('/tus-datos', { deCero: true });
    await marcar(a, 'casilla-entiendo');
    await a.escribir('Tu contraseña', CONTRASENA);
    await a.tocar('boton-decision');
    anotar(a, 'DOCUMENTOS_SIN_GENERAR');
    expect(ultimoCodigo()).toBe('DOCUMENTOS_SIN_GENERAR');
    expect(a.dice()).toContain('Tu cuenta sigue abierta');
    expect(a.valorDe('Tu contraseña')).toBe(CONTRASENA);
    expect(a.controlador.obtener().estado).toBe('arrendador');
  }, 60_000);
});

it('un contrato ajeno o que ya no está, en su pantalla', async () => {
  const otra = await arrendador();
  await rechaza(otra, () => obtenerContrato(p.id), 'NO_ENCONTRADO', /No encontrado/);
  await otra.abrir(`/contrato/${p.id}`, { deCero: true });
  anotar(otra, 'NO_ENCONTRADO');
  expect(otra.dice()).toContain('Contrato no encontrado');
});

it('esa persona ya tiene un contrato en ese lugar', async () => {
  const { a, i } = p;
  const mio = await i.pide(() => crearMiArriendo({ lugar: 'Donde vivo', valor_centavos: MILLON, dia_pago: 5, desde: mesHace(2).slice(0, 7) }, clave()));
  const { url } = await i.pide(() => invitar(mio.id, { con_fotos: false, con_danos: false }));
  sql(`update "Contrato" set estado = 'VENCIDO', fecha_fin = current_date - 40 where id = '${p.id}'`);
  await a.abrir('/invitacion', { deCero: true });
  await a.escribir('El enlace o el código', url);
  await a.tocar('abrir-invitacion');
  await a.tocar('seguir-invitacion');
  await marcar(a, 'Uno que ya agregué');
  await a.tocar(`unidad-${p.unidadId}`);
  await a.escribir('Celular', '3101112233');
  await a.tocar('seguir-existente');
  await marcar(a, 'De palabra');
  await a.tocar('seguir-existente');
  await a.tocar('seguir-existente');
  anotar(a, 'revisar');
  await a.tocar('enviar-invitacion');
  anotar(a, 'YA_TIENE_CONTRATO');
  expect(ultimoCodigo()).toBe('YA_TIENE_CONTRATO');
  expect(a.dice()).toContain('Ese lugar ya tiene un contrato en esas fechas. Escoge otro.');
  // Vuelve al paso del lugar.
  expect(a.dice()).toContain('Uno que ya agregué');
});
