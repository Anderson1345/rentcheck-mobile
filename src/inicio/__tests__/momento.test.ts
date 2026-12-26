// La escena del Inicio de quien arrienda: un dibujo, una frase y un botón por cada cosa que puede ir primero.
import type { PagoRespuesta } from '../../api/pagos';
import type { PanelArrendador } from '../../api/panel';
import { panelEjemplo } from '../../pruebas/datosPanel';
import type { ClaveTarea, Tarea } from '../cola';
import { deQuienes, type EnMemoria, momentoDe, tareasSinLugar } from '../momento';

const base = panelEjemplo();
const tarea = (clave: ClaveTarea): Tarea =>
  ({ clave, titulo: 'De la cola', detalle: null, urgentes: null, destino: '/x' }) as unknown as Tarea;
const pendientes = (extra: object) =>
  ({ ...base, pendientes: { ...base.pendientes, ...extra } }) as unknown as PanelArrendador;
const con = (clave: ClaveTarea, panel: PanelArrendador = base, memoria: EnMemoria = {}) =>
  momentoDe(tarea(clave), panel, memoria);
const CONTRATOS = [{ id: 'c1', inquilino: { nombre: 'Camilo Pardo' } }] as unknown as EnMemoria['contratos'];
const uno = (extra: object) => ({
  cantidad: 1,
  elementos: [{ contrato_id: 'c1', unidad: 'Apto 302', servicio: 'AGUA', mes: '2026-09', ...extra }],
});

it('nada por hacer: calma, y sin botón', () => {
  expect(momentoDe(undefined, base)).toMatchObject({ escena: 'calma', titulo: 'No tienes nada pendiente' });
  expect(momentoDe(undefined, base).boton).toBeUndefined();
});

it('un pago en efectivo se pregunta; de los demás se dice cuántos y de quiénes', () => {
  const pago = (id: string, nombre: string, medio: string) =>
    ({
      id,
      medio,
      monto_centavos: 120_000_000,
      periodo: '2026-10-01T00:00:00.000Z',
      contrato: { inquilino: { nombre } },
    }) as unknown as PagoRespuesta;
  const panel = pendientes({ comprobantes_por_validar: 1 });
  expect(con('comprobantes', panel, { porRevisar: [pago('p1', 'Camilo Pardo', 'EFECTIVO')] })).toMatchObject({
    escena: 'efectivo',
    titulo: '¿Camilo te pagó en efectivo?',
    bajada: expect.stringContaining('$1.200.000'),
    boton: { titulo: 'Responder', destino: { pathname: '/pago/[id]', params: { id: 'p1' } } },
  });
  expect(con('comprobantes', panel, { porRevisar: [pago('p1', 'Zoe Paz', 'TRANSFERENCIA')] })).toMatchObject({
    escena: 'pago',
    titulo: '1 pago por revisar',
    bajada: 'De Zoe',
  });
  // Mientras llegan los nombres, la cantidad y la lista.
  expect(con('comprobantes', panel)).toMatchObject({ titulo: '1 pago por revisar', bajada: undefined, boton: { destino: '/x' } });
});

it('en un desacuerdo no se dice quién tiene la razón', () => {
  const panel = pendientes({ desacuerdos_abiertos: uno({ pago_id: 'p1' }) });
  expect(con('desacuerdos', panel, { contratos: CONTRATOS })).toMatchObject({
    escena: 'versiones',
    titulo: 'Hay dos versiones de un pago',
    bajada: 'Camilo y tú no coinciden',
    boton: { titulo: 'Aclararlo' },
  });
  expect(con('desacuerdos', panel).bajada).toBe('Apto 302 y tú no coinciden');
});

it('servicios y partes: quién, qué y cuánto', () => {
  const servicio = pendientes({ servicios_por_confirmar: uno({ valor_centavos: 8_000_000 }) });
  expect(con('servicios', servicio, { contratos: CONTRATOS })).toMatchObject({
    escena: 'servicios',
    titulo: 'Camilo dice que pagó el agua',
    bajada: '$80.000, de septiembre',
  });
  const parte = pendientes({ partes_por_confirmar: uno({ dicho_centavos: 3_000_000 }) });
  expect(con('partes', parte, { contratos: CONTRATOS })).toMatchObject({
    titulo: 'Camilo dice que te dio su parte del agua',
    bajada: '$30.000, de septiembre',
  });
});

it('deudas y arreglos', () => {
  const mora = { ...base, mora: { ...base.mora, contratos: 3 } } as PanelArrendador;
  expect(con('cobrar', mora)).toMatchObject({ titulo: '3 personas te deben', boton: { titulo: 'Ver a quién cobrar' } });
  const urgentes = pendientes({ solicitudes_abiertas: { total: 4, urgentes: 1 } });
  expect(con('solicitudes', urgentes, { urgentes: ['Goteo, Apto 302'] })).toMatchObject({
    escena: 'arreglo',
    titulo: 'Hay un arreglo urgente',
    bajada: 'Goteo, Apto 302',
  });
  expect(con('solicitudes', pendientes({ solicitudes_abiertas: { total: 4, urgentes: 0 } })).titulo).toBe(
    'Hay 4 arreglos pendientes',
  );
});

it('quien quiere irse, subir el arriendo y decidir', () => {
  const salida = pendientes({
    terminaciones_por_confirmar: {
      cantidad: 1,
      contratos: [{ contrato_id: 'c1', unidad: 'Apto 302', inmueble: 'Los Almendros' }],
    },
  });
  expect(con('terminaciones', salida, { contratos: CONTRATOS })).toMatchObject({
    escena: 'salida',
    titulo: 'Camilo quiere irse antes',
  });
  expect(con('terminaciones', salida)).toMatchObject({ titulo: 'Alguien quiere irse antes', bajada: 'Apto 302, Los Almendros' });
  expect(con('incrementos', pendientes({ incrementos_disponibles: { cantidad: 2, contratos: [] } })).titulo).toBe(
    'Ya puedes subir 2 arriendos',
  );
  expect(
    con('decidir', pendientes({ contratos_por_decidir: { cantidad: 1, fecha_limite_mas_cercana: '2026-11-30' } })),
  ).toMatchObject({ titulo: '1 contrato termina pronto', bajada: 'Decide antes del 30 de noviembre' });
});

it('«De quiénes» no repite nombres ni pasa de dos', () => {
  expect(deQuienes([])).toBeUndefined();
  expect(deQuienes(['Ana', 'Ana'])).toBe('De Ana');
  expect(deQuienes(['Ana', 'Luis'])).toBe('De Ana y Luis');
  expect(deQuienes(['Ana', 'Luis', 'Zoe', 'Iván'])).toBe('De Ana, Luis y 2 más');
});

it('a la franja va lo que no está en la escena ni tiene puerta', () => {
  const claves: ClaveTarea[] = ['comprobantes', 'desacuerdos', 'cobrar', 'solicitudes', 'incrementos', 'decidir'];
  expect(tareasSinLugar(claves.map(tarea)).map((t) => t.clave)).toEqual(['desacuerdos', 'incrementos']);
});
