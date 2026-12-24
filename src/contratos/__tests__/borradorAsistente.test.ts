import type { BorradorDeContrato, OpcionUnidad } from '../../asistente/respuesta';
import { PASO_NUEVO } from '../../componentes/v6/nuevo-contrato/pasos';
import { inmuebleEjemplo, unidadEjemplo } from '../../pruebas/datosInmuebles';
import { borradorDesdeAsistente, completarDelAsistente, formaDePago } from '../borradorAsistente';

const HOY = '2026-10-02';
const INMUEBLES = [
  inmuebleEjemplo({ id: 'i1', unidades: [unidadEjemplo({ id: 'u1', nombre: 'Apto 101', canon_base_centavos: 180_000_000 })] }),
];
const VACIO: BorradorDeContrato['datos'] = {
  inmueble_id: null, unidad_id: null, unidad: null, direccion: null, inquilino_nombre: null, canon_centavos: null,
  dia_pago: null, forma_pago: null, fecha_inicio: null, fecha_fin: null, duracion_meses: null,
};
const borrador = (datos: Partial<BorradorDeContrato['datos']>): BorradorDeContrato => ({
  tipo: 'CONTRATO', datos: { ...VACIO, ...datos }, primer_cobro: null, faltantes: [], opciones_unidad: [], avisos: [],
});
const abrir = (datos: Partial<BorradorDeContrato['datos']>, ocupada?: string, unidad: OpcionUnidad | null = null) => {
  const guardado = borradorDesdeAsistente(borrador(datos), unidad, HOY, 'k');
  return completarDelAsistente(
    guardado.datos,
    INMUEBLES,
    ocupada ? { u1: { contratos: [], fechaInicioSugerida: ocupada } } : {},
    HOY,
  );
};

it.each([
  ['transferencia', 'Transferencia'],
  ['Por Nequi', 'Transferencia'],
  ['llave Bre-B', 'Transferencia'],
  ['consignación bancaria', 'Consignación'],
  ['en efectivo', 'Efectivo'],
  ['efectivo o transferencia', ''],
  ['cheque', ''],
  [null, ''],
])('forma de pago %p → %p', (dicha, esperada) => expect(formaDePago(dicha)).toBe(esperada));

it('lo dicho manda sobre las sugerencias de la unidad', () => {
  const { datos } = abrir(
    { unidad_id: 'u1', canon_centavos: 120_000_000, fecha_inicio: '2026-11-01', fecha_fin: '2027-10-31', duracion_meses: 12 },
    '2027-01-01',
  );
  expect(datos).toMatchObject({
    inmuebleId: 'i1', plantilla: 'VIVIENDA_URBANA_LEY_820', canonCentavos: 120_000_000,
    fechaInicio: '2026-11-01', fechaFin: '2027-10-31', duracionMeses: 12, documento: '', telefono: '',
  });
});

it('lo que no dijo lo llenan la unidad y su ocupación; la fecha de fin sin decir no se inventa', () => {
  const { datos, destino } = abrir({ unidad_id: 'u1', inquilino_nombre: 'Nombre Apellido' }, '2027-01-01');
  expect(datos).toMatchObject({ canonCentavos: 180_000_000, fechaInicio: '2027-01-01', fechaFin: '', duracionMeses: null });
  expect(destino).toBe(PASO_NUEVO.INQUILINO);
  expect(abrir({ unidad_id: 'u1' }).datos.fechaInicio).toBe(HOY);
});

it('la duración dicha sin inicio se cuenta desde el inicio sugerido, también si no es una ficha', () => {
  expect(abrir({ unidad_id: 'u1', duracion_meses: 12 }).datos).toMatchObject({ fechaFin: '2027-10-01', duracionMeses: 12 });
  expect(abrir({ unidad_id: 'u1', duracion_meses: 18 }).datos).toMatchObject({ fechaFin: '2028-04-01', duracionMeses: null });
});

it('si la fecha de fin no cuadra con los meses, vale la fecha de fin', () => {
  expect(
    abrir({ fecha_inicio: '2026-11-01', fecha_fin: '2027-11-15', duracion_meses: 12 }).datos,
  ).toMatchObject({ fechaFin: '2027-11-15', duracionMeses: null });
});

it('la unidad elegida en el chat entra; una que ya no existe o ninguna deja en el paso 1', () => {
  const opcion = { inmueble_id: 'i1', unidad_id: 'u1', unidad: 'Apto 101', direccion: '', libre: true };
  expect(abrir({}, undefined, opcion).datos.unidadId).toBe('u1');
  expect(abrir({}).destino).toBe(PASO_NUEVO.UNIDAD);
});
