// Contrato nuevo en ocho pasos (RV6-F5): respaldo, reglas, tope legal, borradores viejos y el papel que se va escribiendo.
import { act } from 'react-test-renderer';

import Nuevo from '../../app/(arrendador)/contrato/nuevo';
import { ErrorApi } from '../api/cliente';
import type { ContratoResumen } from '../api/contratos';
import { CLAVE_BORRADOR } from '../contratos/borrador';
import { type BorradorContrato, borradorInicial } from '../contratos/esquemas';
import { crearToken } from '../pruebas/crearToken';
import { contratoListaEjemplo } from '../pruebas/datosContratos';
import { inmuebleEjemplo, unidadEjemplo } from '../pruebas/datosInmuebles';
import { precioEjemplo } from '../pruebas/datosPrecio';
import { campoDe, escribirEn, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, HOY_PRUEBAS, restaurarReloj } from '../pruebas/reloj';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockReplace = jest.fn();
const mockLlavero = new Map<string, string>();
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: mockReplace, back: jest.fn(), canGoBack: () => true }),
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
  usePreventRemove: () => () => undefined,
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@react-native-community/datetimepicker', () => ({ __esModule: true, default: () => null }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (c: string) => mockLlavero.get(c) ?? null,
  setItemAsync: async (c: string, v: string) => void mockLlavero.set(c, v),
  deleteItemAsync: async (c: string) => void mockLlavero.delete(c),
}));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
  },
}));

type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];

const SESION: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta', correo: 'm@x.co' },
};
const INMUEBLE = inmuebleEjemplo({
  unidades: [
    unidadEjemplo({ id: 'u1', nombre: 'Apto 302', canon_base_centavos: 180_000_000 }),
    unidadEjemplo({ id: 'u2', nombre: 'Local 1', tipo: 'LOCAL', uso_permitido: 'COMERCIAL' }),
  ],
});

let contratos: ContratoResumen[] = [];
let tope: () => Promise<unknown>;
const topeDe = (extra: Partial<ReturnType<typeof precioEjemplo>['tope_legal']> = {}) => ({
  ...precioEjemplo().tope_legal,
  ...extra,
});

/** Un contrato lleno, listo para el paso que se pida. */
const lleno = (extra: Partial<BorradorContrato> = {}): BorradorContrato => ({
  ...borradorInicial(HOY_PRUEBAS),
  inmuebleId: INMUEBLE.id,
  unidadId: 'u1',
  plantilla: 'VIVIENDA_URBANA_LEY_820',
  modoInquilino: 'nuevo',
  nombre: 'Camilo Pardo',
  documento: '1020304050',
  telefono: '3001234567',
  canonCentavos: 180_000_000,
  fechaInicio: '2026-11-01',
  fechaFin: '2027-10-31',
  duracionMeses: 12,
  diaPago: '5',
  formaPago: 'Transferencia',
  datosRecaudo: 'Bancolombia 123',
  ...extra,
});
const guardar = (paso: number, datos: BorradorContrato, version = 2) =>
  mockLlavero.set(
    CLAVE_BORRADOR,
    JSON.stringify({ version, arrendadorId: 'a1', paso, datos, canonEditado: true, inicioManual: true }),
  );

const esperar = () => act(async () => void (await new Promise<void>((r) => setTimeout(r, 10))));
const porEtiqueta = (raiz: Raiz, etiqueta: string) =>
  raiz.root.findAll((n) => n.props.accessibilityLabel === etiqueta && !!n.props.onPress)[0];
const tocar = async (raiz: Raiz, etiqueta: string) => {
  const nodo = porEtiqueta(raiz, etiqueta);
  if (!nodo) throw new Error(`No hay «${etiqueta}» en: ${textosDe(raiz).join(' | ')}`);
  await act(async () => void nodo.props.onPress());
  await esperar();
};
const paso = (raiz: Raiz) => textosDe(raiz).find((t) => t.startsWith('Paso '));
const papel = (raiz: Raiz) =>
  String(
    raiz.root.find((n) => typeof n.type === 'string' && n.props.testID === 'folio').props
      .accessibilityLabel,
  );
const cuerpo = () => mockPost.mock.calls.find(([ruta]) => ruta === '/contratos')?.[1];

let abiertas: Raiz[] = [];
async function abrir(params: Record<string, string> = { continuar: '1' }) {
  mockParams = params;
  const { raiz } = await renderizarPantalla(<Nuevo />, SESION);
  abiertas.push(raiz);
  await esperar();
  return raiz;
}

beforeEach(() => {
  fijarReloj();
  mockGet.mockReset();
  mockPost.mockReset().mockResolvedValue({ id: 'nuevo1' });
  mockReplace.mockReset();
  mockLlavero.clear();
  contratos = [];
  tope = async () => topeDe();
  mockGet.mockImplementation(async (ruta: string) => {
    if (ruta === '/arrendadores/perfil') {
      return { id: 'a1', nombre: 'Marta', correo: 'm@x.co', telefono: '3', cedula: '10', creado_en: 'x' };
    }
    if (ruta === '/inmuebles') return [INMUEBLE];
    if (ruta === '/contratos') return contratos;
    if (ruta === '/inquilinos') return [];
    if (ruta.endsWith('/tope-canon')) return tope();
    throw new Error(`GET inesperado ${ruta}`);
  });
});
afterEach(async () => {
  const cerrar = abiertas;
  abiertas = [];
  await act(async () => cerrar.forEach((r) => r.unmount()));
  restaurarReloj();
});

describe('paso 6: respaldo', () => {
  it('un codeudor se escribe en datos_fiador_o_poliza; el cuerpo de la petición es el de siempre', async () => {
    guardar(5, lleno());
    const raiz = await abrir();
    expect(paso(raiz)).toBe('Paso 6 de 8');
    expect(porEtiqueta(raiz, 'Nadie').props.accessibilityState).toMatchObject({ checked: true });
    await tocar(raiz, 'Codeudor');
    // Escogido sin decir quién no deja seguir.
    await tocar(raiz, 'Siguiente');
    expect(paso(raiz)).toBe('Paso 6 de 8');
    expect(textosDe(raiz)).toContain('Escribe el nombre del codeudor, o elige «Nadie».');
    await escribirEn(raiz, 'Nombre completo', 'Pedro Ruiz');
    await escribirEn(raiz, 'Cédula', '99');
    await escribirEn(raiz, 'Celular', '319 555');
    expect(papel(raiz)).toContain('Responde: codeudor Pedro Ruiz, con cédula 99 y celular 319 555.');
    await tocar(raiz, 'Siguiente');
    await tocar(raiz, 'Ver el contrato completo');
    await tocar(raiz, 'Crear contrato');
    expect(cuerpo()).toEqual({
      unidad_id: 'u1',
      tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
      canon_centavos: 180_000_000,
      dia_pago: 5,
      fecha_inicio: '2026-11-01',
      fecha_fin: '2027-10-31',
      forma_pago: 'Transferencia',
      datos_recaudo: 'Bancolombia 123',
      datos_fiador_o_poliza: 'codeudor Pedro Ruiz, con cédula 99 y celular 319 555',
      inquilino_nuevo: { nombre: 'Camilo Pardo', cedula: '1020304050', telefono: '3001234567' },
    });
  });

  it('cambiar de codeudor a póliza y a nadie no deja restos', async () => {
    guardar(5, lleno());
    const raiz = await abrir();
    await tocar(raiz, 'Fiador');
    await escribirEn(raiz, 'Nombre completo', 'Ana Gil');
    await tocar(raiz, 'Póliza');
    await escribirEn(raiz, 'Aseguradora', 'Seguros X');
    await escribirEn(raiz, 'Número de la póliza', 'A-1');
    expect(papel(raiz)).toContain('póliza de arrendamiento con Seguros X, número A-1');
    expect(papel(raiz)).not.toContain('Ana Gil');
    await tocar(raiz, 'Nadie');
    expect(papel(raiz)).toContain('No lleva codeudor, fiador ni póliza.');
  });

  it('lo escrito a mano sale completo, se conserva al ir y volver y solo se borra si se pide', async () => {
    const texto = 'Mi hermana Rosa responde, C.C. 52.111, y firma aparte';
    guardar(5, lleno({ datosFiador: texto }));
    const raiz = await abrir();
    expect(campoDe(raiz, 'Quién responde')?.props.value).toBe(texto);
    expect(porEtiqueta(raiz, 'Codeudor')).toBeUndefined();
    await tocar(raiz, 'Siguiente');
    await tocar(raiz, 'Atrás');
    expect(campoDe(raiz, 'Quién responde')?.props.value).toBe(texto);
    await tocar(raiz, 'Borrar esto y escoger de la lista');
    expect(porEtiqueta(raiz, 'Nadie').props.accessibilityState).toMatchObject({ checked: true });
  });
});

describe('paso 7: reglas', () => {
  const interruptor = (raiz: Raiz, nombre: string) =>
    raiz.root.findAll(
      (n) => n.props.accessibilityRole === 'switch' && n.props.accessibilityLabel === nombre && !!n.props.onPress,
    )[0];

  it('lo que se prende y lo que se escribe van juntos en condicionesParticularesTexto', async () => {
    guardar(6, lleno());
    const raiz = await abrir();
    expect(paso(raiz)).toBe('Paso 7 de 8');
    await act(async () => void interruptor(raiz, 'Se aceptan mascotas').props.onPress());
    await escribirEn(raiz, 'Otra regla', 'No se fuma adentro.');
    await tocar(raiz, 'Ver el contrato completo');
    expect(textosDe(raiz)).toContain('Se aceptan mascotas. No se fuma adentro.');
    await tocar(raiz, 'Crear contrato');
    expect(cuerpo().condicionesParticularesTexto).toBe('Se aceptan mascotas. No se fuma adentro.');
    expect(cuerpo()).not.toHaveProperty('datos_fiador_o_poliza');
  });

  it('apagarla la quita; en vivienda no se ofrece lo que la plantilla ya dice', async () => {
    guardar(6, lleno({ condiciones: 'Se aceptan mascotas. No se fuma adentro.' }));
    const raiz = await abrir();
    expect(interruptor(raiz, 'Se aceptan mascotas').props.accessibilityState).toMatchObject({ checked: true });
    expect(campoDe(raiz, 'Otra regla')?.props.value).toBe('No se fuma adentro.');
    expect(interruptor(raiz, 'Paga los servicios')).toBeUndefined();
    await act(async () => void interruptor(raiz, 'Se aceptan mascotas').props.onPress());
    expect(papel(raiz)).toContain('También acuerdan: No se fuma adentro.');
    expect(papel(raiz)).not.toContain('mascotas');
  });

  it('un texto propio parecido no se toca ni se convierte en interruptor', async () => {
    const texto = 'Se aceptan mascotas pequeñas.\nEl jardín lo cuida quien arrienda.';
    guardar(6, lleno({ condiciones: texto }));
    const raiz = await abrir();
    expect(interruptor(raiz, 'Se aceptan mascotas').props.accessibilityState).toMatchObject({ checked: false });
    expect(campoDe(raiz, 'Otra regla')?.props.value).toBe(texto);
    await tocar(raiz, 'Ver el contrato completo');
    await tocar(raiz, 'Crear contrato');
    expect(cuerpo().condicionesParticularesTexto).toBe(texto);
  });

  it('en un local pide a qué se dedica', async () => {
    guardar(6, lleno({ unidadId: 'u2', plantilla: 'LOCAL_COMERCIAL' }));
    const raiz = await abrir();
    expect(campoDe(raiz, 'A qué se dedica el local y otras reglas')).toBeDefined();
    expect(interruptor(raiz, 'Se aceptan mascotas')).toBeUndefined();
    expect(interruptor(raiz, 'Paga los servicios')).toBeDefined();
  });
});

describe('tope legal en el paso 3', () => {
  it('lo dice el servidor; si el arriendo lo pasa, avisa y deja seguir', async () => {
    guardar(2, lleno());
    const raiz = await abrir();
    expect(textosDe(raiz)).toContain('El tope legal de esta vivienda');
    expect(textosDe(raiz)).toContain('El máximo es $2.300.000 al mes.');
    await escribirEn(raiz, 'Arriendo mensual en pesos', '2400000');
    expect(textosDe(raiz)).toContain('Pasa del tope legal');
    await tocar(raiz, 'Siguiente');
    expect(paso(raiz)).toBe('Paso 4 de 8');
  });

  it.each([
    ['sin avalúo', async () => topeDe({ tope_centavos: null })],
    ['no aplica', async () => topeDe({ aplica: false, tope_centavos: null })],
    ['falla', async () => Promise.reject(new ErrorApi({ codigo: 'NO_ENCONTRADO', mensaje: 'x', status: 404 }))],
  ])('%s: no se muestra ni estorba', async (_caso, respuesta) => {
    tope = respuesta;
    guardar(2, lleno());
    const raiz = await abrir();
    expect(textosDe(raiz).join('|')).not.toMatch(/tope legal/i);
    await tocar(raiz, 'Siguiente');
    expect(paso(raiz)).toBe('Paso 4 de 8');
  });

  it('al crear, «Bajarlo» deja el máximo en el contrato y no crea nada solo', async () => {
    guardar(7, lleno({ canonCentavos: 240_000_000 }));
    mockPost.mockRejectedValueOnce(
      new ErrorApi({
        codigo: 'CANON_SUPERA_TOPE_LEGAL',
        mensaje: 'x',
        status: 422,
        detalles: { canon_centavos: 240_000_000, tope_centavos: 230_000_000 },
      }),
    );
    const raiz = await abrir();
    await tocar(raiz, 'Crear contrato');
    await tocar(raiz, 'Bajarlo a $2.300.000');
    expect(textosDe(raiz)).toContain('$2.300.000 cada mes. Sin depósito.');
    expect(mockPost).toHaveBeenCalledTimes(1);
    await tocar(raiz, 'Crear contrato');
    expect(mockPost.mock.calls[1][1]).toMatchObject({ canon_centavos: 230_000_000 });
    expect(mockPost.mock.calls[1][1]).not.toHaveProperty('confirmar_supera_tope');
  });
});

describe('las respuestas del paso 4 al retomar', () => {
  it('lo ya guardado sale respondido, con «Cambiar», y al cambiarlo se cierra', async () => {
    guardar(3, lleno());
    const raiz = await abrir();
    expect(paso(raiz)).toBe('Paso 4 de 8');
    await tocar(raiz, 'Paga cada mes El día 5. Cambiar');
    await tocar(raiz, 'Día 10');
    expect(porEtiqueta(raiz, 'Paga cada mes El día 10. Cambiar')).toBeDefined();
  });

  it('el día que falta queda abierto', async () => {
    guardar(3, lleno({ diaPago: '' }));
    const raiz = await abrir();
    expect(porEtiqueta(raiz, 'Día 10')).toBeDefined();
  });
});

describe('un borrador guardado con seis pasos', () => {
  it('el que iba en «Revisar» abre en el contrato completo y crea exactamente lo mismo', async () => {
    guardar(
      5,
      lleno({
        unidadId: 'u2',
        plantilla: 'LOCAL_COMERCIAL',
        depositoCentavos: 300_000_000,
        datosFiador: 'Pedro Ruiz, C.C. 10.202, codeudor solidario',
        condiciones: 'Solo para panadería.\nCierra a las 9.',
      }),
      1,
    );
    const raiz = await abrir();
    expect(paso(raiz)).toBe('Paso 8 de 8');
    expect(textosDe(raiz)).toContain('$1.800.000 cada mes. Depósito de $3.000.000.');
    await tocar(raiz, 'Crear contrato');
    expect(cuerpo()).toMatchObject({
      unidad_id: 'u2',
      deposito_centavos: 300_000_000,
      datos_fiador_o_poliza: 'Pedro Ruiz, C.C. 10.202, codeudor solidario',
      condicionesParticularesTexto: 'Solo para panadería.\nCierra a las 9.',
    });
  });

  it('el que iba en «Cómo paga» sigue ahí', async () => {
    guardar(4, lleno(), 1);
    expect(paso(await abrir())).toBe('Paso 5 de 8');
  });
});

describe('el papel que se va escribiendo', () => {
  it('se llena con cada respuesta y dice qué falta; nunca lleva un dibujo si ya tiene la cifra', async () => {
    const raiz = await abrir({});
    expect(papel(raiz)).toBe(
      'Así va el contrato. Marta entrega en arriendo por llenar, en por llenar.',
    );
    const dibujos = () => raiz.root.findAll((n) => n.props.nombre === 'lapiz').length;
    expect(dibujos()).toBeGreaterThan(0);
    await act(async () => {
      raiz.root.findAll((n) => n.props.testID === 'unidad-asistente' && n.props.onPress)[0].props.onPress();
    });
    await esperar();
    await escribirEn(raiz, 'Nombre completo', 'Camilo Pardo');
    expect(papel(raiz)).toContain('Lo recibe Camilo Pardo, con cédula por llenar.');
    await escribirEn(raiz, 'Cédula', '1020304050');
    await escribirEn(raiz, 'Celular', '3001234567');
    await tocar(raiz, 'Siguiente');
    expect(papel(raiz)).toContain('El arriendo es de $1.800.000 cada mes.');
    expect(dibujos()).toBe(0);
  });

  it('una unidad con contrato por empezar dice desde cuándo', async () => {
    contratos = [
      contratoListaEjemplo({
        id: 'c1',
        estado: 'PROGRAMADO',
        fecha_inicio: '2026-12-01T00:00:00Z',
        fecha_fin: '2027-11-30T00:00:00Z',
        unidad: { id: 'u2', nombre: 'Local 1', tipo: 'LOCAL' },
      }),
    ];
    const raiz = await abrir({});
    expect(textosDe(raiz).join('|')).toContain('Contrato desde diciembre de 2026');
    expect(hayBoton(raiz, 'Siguiente')).toBe(false);
  });
});
