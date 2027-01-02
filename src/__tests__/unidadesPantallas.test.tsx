// Nueva unidad y editar unidad: campos según el uso, envío de solo lo cambiado, errores del
// servidor, eliminar con confirmación y foto de la unidad. El cliente de API se simula; los
// esquemas, hooks y errores son los reales.
import { Image } from 'expo-image';
import { Alert, TextInput } from 'react-native';
import { act } from 'react-test-renderer';

import DetalleUnidad from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]';
import EditarUnidad from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/editar';
import FotosUnidad from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/fotos';
import LugarUnidad from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/lugar';
import NuevaUnidad from '../../app/(arrendador)/inmueble/[id]/unidad/nueva';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import { borradorInicial } from '../contratos/esquemas';
import { rutaCobrar } from '../inicio/cola';
import { crearToken } from '../pruebas/crearToken';
import { contratoListaEjemplo } from '../pruebas/datosContratos';
import { panelEjemplo, unidadOcupacion } from '../pruebas/datosPanel';
import { inmuebleEjemplo, unidadEjemplo, unidadPrincipalNueva } from '../pruebas/datosInmuebles';
import {
  botonDe,
  cambiar,
  campoDe,
  escribirEn,
  hayBoton,
  renderizarPantalla as montarConConsultas,
  respuestaDe,
  textosDe,
} from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';

const mockLlavero = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (c: string) => mockLlavero.get(c) ?? null,
  setItemAsync: async (c: string, v: string) => void mockLlavero.set(c, v),
  deleteItemAsync: async (c: string) => void mockLlavero.delete(c),
}));

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPatch = jest.fn();
const mockDelete = jest.fn();
const mockSubir = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockDismissTo = jest.fn();
const mockElegir = jest.fn();
let mockParams: Record<string, string> = {};
let mockContratos: unknown[] = [];

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    replace: mockReplace,
    dismissTo: mockDismissTo,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    // Los contratos van aparte: también los pide Editar.
    get: (...a: unknown[]) =>
      a[0] === '/contratos' ? Promise.resolve(mockContratos) : mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
    patch: (...a: unknown[]) => mockPatch(...a),
    delete: (...a: unknown[]) => mockDelete(...a),
    subirArchivo: (...a: unknown[]) => mockSubir(...a),
  },
}));
jest.mock('../utilidades/foto', () => ({
  ...jest.requireActual('../utilidades/foto'),
  elegirFoto: (...a: unknown[]) => mockElegir(...a),
}));

const FOTO = { uri: 'file:///cache/u.jpg', name: 'portada.jpg', type: 'image/jpeg' as const };
type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];
const montajes: Awaited<ReturnType<typeof montarConConsultas>>[] = [];

const esperar = () =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });

async function renderizarPantalla(...args: Parameters<typeof montarConConsultas>) {
  const montaje = await montarConConsultas(...args);
  montajes.push(montaje);
  await esperar();
  return montaje;
}
const porEtiqueta = (raiz: Raiz, etiqueta: string) =>
  raiz.root.findAll(
    (n) =>
      n.props.accessibilityLabel === etiqueta && !!n.props.onPress && !!n.props.accessibilityRole,
  );
const tocar = (raiz: Raiz, etiqueta: string) =>
  act(async () => {
    porEtiqueta(raiz, etiqueta)[0].props.onPress();
  });
const pulsar = (raiz: Raiz, titulo: string) =>
  act(async () => {
    botonDe(raiz, titulo).props.onPress();
  });
const puertas = (raiz: Raiz) => [
  ...new Set(
    raiz.root
      .findAll((n) => typeof n.props.testID === 'string' && n.props.testID.startsWith('puerta-'))
      .map((n) => (n.props.testID as string).slice('puerta-'.length)),
  ),
];
/** Solo fotos: los dibujos de la app no tienen dirección. */
const imagenes = (raiz: Raiz) =>
  raiz.root.findAllByType(Image).filter((n) => typeof n.props.source?.uri === 'string');

async function llenarResidencial(raiz: Raiz) {
  await escribirEn(raiz, '¿Cómo la llamas?', ' Apto 101 ');
  await escribirEn(raiz, 'Arriendo que pides', '1200000');
  await escribirEn(raiz, 'Área en m²', '58,5');
  await escribirEn(raiz, 'Habitaciones', '2');
  await escribirEn(raiz, 'Baños', '1');
  await escribirEn(raiz, 'Personas', '4');
}

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'setImmediate', 'nextTick'] });
  jest.restoreAllMocks();
  for (const m of [
    mockGet,
    mockPost,
    mockPatch,
    mockDelete,
    mockSubir,
    mockPush,
    mockBack,
    mockReplace,
    mockDismissTo,
    mockElegir,
  ]) {
    m.mockReset();
  }
  mockParams = { id: 'i1', unidadId: 'u1' };
  mockContratos = [];
  mockLlavero.clear();
  mockGet.mockResolvedValue(inmuebleEjemplo());
  mockPost.mockResolvedValue(unidadEjemplo());
  mockPatch.mockResolvedValue(unidadEjemplo());
  mockDelete.mockResolvedValue(unidadEjemplo());
});

afterEach(() => {
  act(() => {
    for (const { raiz, cliente } of montajes.splice(0)) {
      raiz.unmount();
      cliente.clear();
    }
  });
  jest.useRealTimers();
});

describe('Detalle de una unidad libre', () => {
  const servir = (panel = panelEjemplo(), unidad = unidadEjemplo()) =>
    mockGet.mockImplementation(async (ruta: string) => {
      if (ruta === '/inmuebles/i1') return inmuebleEjemplo({ unidades: [unidad] });
      if (ruta === '/arrendadores/panel') return panel;
      return [];
    });

  it.each(['2027-03-01', null])('fecha libre_desde del panel: %s', async (libre_desde) => {
    const base = panelEjemplo();
    servir({
      ...base,
      ocupacion: {
        ...base.ocupacion,
        unidades_detalle: [{ ...unidadOcupacion('u1', 'i1', 'LIBRE'), libre_desde }],
      },
    });
    const { raiz } = await renderizarPantalla(<DetalleUnidad />);
    const todo = textosDe(raiz).join('|');
    expect(todo.includes('Libre desde el 1 de marzo de 2027')).toBe(libre_desde !== null);
    expect(todo.includes('Está libre')).toBe(libre_desde === null);
  });

  it('Fotos, Datos y Precio, y las dos formas de arrendarla', async () => {
    servir();
    const { raiz } = await renderizarPantalla(<DetalleUnidad />);
    // EA2 B1: la cuarta es la historia del lugar.
    expect(puertas(raiz)).toEqual(['fotos', 'datos', 'precio', 'historia']);
    expect(textosDe(raiz)).toContain('$1.800.000');
    await pulsar(raiz, 'Hacer el contrato');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/contrato/nuevo',
      params: { inmuebleId: 'i1', unidadId: 'u1' },
    });
    await pulsar(raiz, 'Ya le arriendo a alguien');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/contrato/existente',
      params: { unidadId: 'u1' },
    });
    await pulsar(raiz, 'Precio');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]/precio',
      params: { id: 'i1', unidadId: 'u1' },
    });
    await pulsar(raiz, 'Fotos');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]/fotos',
      params: { id: 'i1', unidadId: 'u1' },
    });
    await pulsar(raiz, 'Datos');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]/editar',
      params: { id: 'i1', unidadId: 'u1' },
    });
  });

  it('cómo es se ve en Datos, con el área como se escribe aquí; completa, no marca nada', async () => {
    servir();
    const datos = await renderizarPantalla(<EditarUnidad />);
    expect(respuestaDe(datos.raiz, 'Área')).toBe('58,5 m²');
    expect(respuestaDe(datos.raiz, 'Habitaciones')).toBe('2');
    expect(respuestaDe(datos.raiz, 'Baños')).toBe('2');
    const { raiz } = await renderizarPantalla(<DetalleUnidad />);
    expect(textosDe(raiz)).not.toContain('Faltan datos');
  });

  it('recién creada: no inventa precio ni datos, y pide completarlos', async () => {
    servir(panelEjemplo(), unidadPrincipalNueva({ id: 'u1' }));
    const { raiz } = await renderizarPantalla(<DetalleUnidad />);
    const textos = textosDe(raiz);
    expect(textos).toContain('Falta ponerlo');
    expect(textos.join('|')).not.toContain('$0');
    expect(textos).toContain('Faltan datos');
    await pulsar(raiz, 'Datos');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]/editar',
      params: { id: 'i1', unidadId: 'u1' },
    });
  });

  it.each([
    ['basta un solo dato en null', { numero_banos: null }, true],
    [
      'una comercial sin esos datos está completa',
      {
        uso_permitido: 'COMERCIAL' as const,
        metros_cuadrados: null,
        numero_habitaciones: null,
        numero_banos: null,
        ocupantes_maximos: null,
      },
      false,
    ],
  ])('datos por completar: %s', async (_caso, extra, falta) => {
    servir(panelEjemplo(), unidadEjemplo(extra));
    const { raiz } = await renderizarPantalla(<DetalleUnidad />);
    expect(textosDe(raiz).includes('Faltan datos')).toBe(falta);
  });

  it('con un contrato a medio hacer para ella, ofrece seguirlo donde iba', async () => {
    servir();
    mockLlavero.set(
      'borrador_contrato_v1',
      JSON.stringify({
        version: 1,
        arrendadorId: 'a1',
        paso: 2,
        datos: { ...borradorInicial('2026-10-02'), inmuebleId: 'i1', unidadId: 'u1' },
        canonEditado: false,
        inicioManual: false,
      }),
    );
    const sesion: DatosSesion = {
      token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
      rol: 'arrendador',
      usuario: { id: 'a1', nombre: 'Marta', correo: 'm@x.co' },
    };
    const { raiz } = await renderizarPantalla(<DetalleUnidad />, sesion);
    await esperar();
    expect(hayBoton(raiz, 'Hacer el contrato')).toBe(false);
    expect(textosDe(raiz)).toContain('Vas en el paso 3');
    await pulsar(raiz, 'Seguir con el contrato');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/contrato/nuevo',
      params: { inmuebleId: 'i1', unidadId: 'u1', continuar: '1' },
    });
  });

  it('quién la tuvo antes: abre su contrato', async () => {
    servir();
    mockContratos = [
      contratoListaEjemplo({ id: 'viejo', unidad_id: 'u1', estado: 'VENCIDO' }),
      contratoListaEjemplo({ id: 'ajeno', unidad_id: 'u2', estado: 'VENCIDO' }),
    ];
    const { raiz } = await renderizarPantalla(<DetalleUnidad />);
    expect(hayBoton(raiz, 'Camilo Pardo')).toBe(false);
    await pulsar(raiz, 'Contratos anteriores');
    await pulsar(raiz, 'Camilo Pardo');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]',
      params: { id: 'viejo' },
    });
  });

  it('por empezar: dice cuándo y quién llega, y es la misma pantalla de una con contrato', async () => {
    servir();
    mockContratos = [
      contratoListaEjemplo({ unidad_id: 'u1', estado: 'PROGRAMADO', fecha_inicio: '2027-01-15' }),
    ];
    const { raiz } = await renderizarPantalla(<DetalleUnidad />);
    const textos = textosDe(raiz);
    expect(textos.join('|')).toContain('Empieza el 15 de enero de 2027');
    expect(textos.join('|')).toContain('|Camilo Pardo');
    expect(puertas(raiz)).toEqual(['pagos', 'contrato', 'arreglos', 'lugar']);
    expect(hayBoton(raiz, 'Hacer el contrato')).toBe(false);
    expect(hayBoton(raiz, 'Cobrar')).toBe(false);
    expect(mockGet.mock.calls.flat()).not.toContain('/contratos/c1/estado-cuenta');
  });
});

describe('Detalle de una unidad con contrato', () => {
  const periodo = (mes: string, estado: string) => ({
    periodo: `${mes}-01`,
    fechaLimite: `${mes}-05`,
    canonVigenteCentavos: 180_000_000,
    montoAprobadoCentavos: 0,
    estado,
  });
  // La cuenta se pide cuando ya se sabe del contrato: son varios turnos seguidos.
  const terminarDeCargar = () =>
    act(async () => {
      await jest.advanceTimersByTimeAsync(50);
    });
  let periodos: unknown[] = [];
  let pagos: unknown[] = [];
  let solicitudes: unknown[] = [];
  let fallaCuenta = false;
  beforeEach(() => {
    periodos = [];
    pagos = [];
    solicitudes = [];
    fallaCuenta = false;
    mockContratos = [contratoListaEjemplo({ id: 'c1', unidad_id: 'u1' })];
    mockGet.mockImplementation(async (ruta: string) => {
      if (ruta === '/inmuebles/i1') return inmuebleEjemplo();
      // El Panel cuenta lo mismo que traen las listas: con cero, la app no las pide.
      if (ruta === '/arrendadores/panel') {
        const base = panelEjemplo();
        const abiertas = (solicitudes as { estado: string; urgencia: string }[]).filter((s) => s.estado !== 'RESUELTO');
        return {
          ...base,
          pendientes: {
            ...base.pendientes,
            comprobantes_por_validar: pagos.length,
            solicitudes_abiertas: {
              total: abiertas.length,
              urgentes: abiertas.filter((s) => s.urgencia === 'ALTO').length,
            },
          },
        };
      }
      if (ruta.includes('estado-cuenta')) {
        if (fallaCuenta) throw new ErrorSinConexion();
        return { periodos };
      }
      if (/^\/contratos\/c1$/.test(ruta)) {
        return {
          ...contratoListaEjemplo({ id: 'c1' }),
          inquilino: { id: 'q1', nombre: 'Camilo Pardo', telefono: '3001234567' },
        };
      }
      if (/pagos/.test(ruta)) return pagos;
      if (/mantenimiento|solicitudes/.test(ruta)) return solicitudes;
      return [];
    });
  });

  it('debe: cuántos meses, cuánto, y Cobrar lleva a la pantalla del recordatorio', async () => {
    periodos = [periodo('2030-01', 'VENCIDO'), periodo('2030-02', 'VENCIDO')];
    const { raiz } = await renderizarPantalla(<DetalleUnidad />);
    await terminarDeCargar();
    const textos = textosDe(raiz);
    expect(textos.join('|')).toContain('|Camilo Pardo');
    expect(textos).toContain('Debe 2 meses, $3.600.000');
    await pulsar(raiz, 'Cobrar');
    expect(mockPush).toHaveBeenLastCalledWith(rutaCobrar('c1'));
    // Escribirle a quien debe pasa siempre por ahí.
    await pulsar(raiz, 'Escribir');
    expect(mockPush).toHaveBeenLastCalledWith(rutaCobrar('c1'));
  });

  it('mandó un pago: lleva a revisarlo', async () => {
    periodos = [periodo('2030-03', 'EN_REVISION')];
    pagos = [
      {
        id: 'p1',
        contrato_id: 'c1',
        estado: 'PENDIENTE',
        periodo: '2030-03-01',
        monto_centavos: 180_000_000,
        contrato: { id: 'c1', unidad: { id: 'u1' } },
      },
    ];
    const { raiz } = await renderizarPantalla(<DetalleUnidad />);
    await terminarDeCargar();
    expect(textosDe(raiz)).toContain('Envió el pago de marzo');
    await pulsar(raiz, 'Revisar el pago');
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/pago/[id]', params: { id: 'p1' } });
    expect(hayBoton(raiz, 'Cobrar')).toBe(false);
  });

  it('si el Panel ya no cuenta ninguno, no sigue mostrando el pago ni el arreglo que quedaron guardados', async () => {
    periodos = [periodo('2030-03', 'EN_REVISION')];
    pagos = [{ id: 'p1', contrato_id: 'c1', estado: 'PENDIENTE', periodo: '2030-03-01', monto_centavos: 1 }];
    solicitudes = [{ id: 's1', unidad_id: 'u1', estado: 'PENDIENTE', urgencia: 'ALTO' }];
    const { raiz, cliente } = await renderizarPantalla(<DetalleUnidad />);
    await terminarDeCargar();
    expect(textosDe(raiz)).toContain('Envió el pago de marzo');
    expect(textosDe(raiz)).toContain('Urgente');
    // Los respondió en otra pestaña: con cero en el Panel esas listas no se vuelven a pedir.
    pagos = [];
    solicitudes = [];
    periodos = [periodo('2030-04', 'PENDIENTE')];
    await act(async () => {
      await cliente.refetchQueries({
        predicate: ({ queryKey }) => !['pagos', 'solicitudes'].some((k) => JSON.stringify(queryKey).includes(k)),
      });
    });
    await terminarDeCargar();
    expect(textosDe(raiz)).toContain('Al día. Paga el 5 de abril');
    expect(textosDe(raiz)).not.toContain('Urgente');
  });

  it('al día: cuándo es el próximo pago', async () => {
    periodos = [periodo('2030-04', 'PENDIENTE')];
    const { raiz } = await renderizarPantalla(<DetalleUnidad />);
    await terminarDeCargar();
    expect(textosDe(raiz)).toContain('Al día. Paga el 5 de abril');
    // Al día no hay nada que hacer: ningún botón.
    expect(hayBoton(raiz, 'Cobrar')).toBe(false);
    expect(hayBoton(raiz, 'Revisar el pago')).toBe(false);
    expect(puertas(raiz)).toEqual(['pagos', 'contrato', 'arreglos', 'lugar']);
    await pulsar(raiz, 'Pagos');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]/estado-cuenta',
      params: { id: 'c1' },
    });
    await pulsar(raiz, 'Contrato');
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/contrato/[id]', params: { id: 'c1' } });
  });

  it('si la cuenta no carga, no dice que está al día', async () => {
    fallaCuenta = true;
    const { raiz } = await renderizarPantalla(<DetalleUnidad />);
    await terminarDeCargar();
    expect(textosDe(raiz).join('|')).not.toContain('Al día');
    expect(hayBoton(raiz, 'Probar otra vez')).toBe(true);
    // Lo demás sigue a mano.
    expect(hayBoton(raiz, 'Pagos')).toBe(true);
  });

  it('Arreglos abre los de esta unidad y dice «Urgente» solo si uno abierto lo es', async () => {
    const arreglo = (id: string, extra: object = {}) => ({
      id,
      unidad_id: 'u1',
      estado: 'PENDIENTE',
      urgencia: 'BAJO',
      ...extra,
    });
    solicitudes = [arreglo('s1'), arreglo('s2', { urgencia: 'ALTO', estado: 'RESUELTO' })];
    const una = await renderizarPantalla(<DetalleUnidad />);
    await terminarDeCargar();
    expect(textosDe(una.raiz)).not.toContain('Urgente');
    solicitudes = [arreglo('s1', { urgencia: 'ALTO' })];
    const dos = await renderizarPantalla(<DetalleUnidad />);
    await terminarDeCargar();
    expect(textosDe(dos.raiz)).toContain('Urgente');
    await pulsar(dos.raiz, 'Arreglos');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mantenimiento',
      params: { unidadId: 'u1' },
    });
  });
});

describe('El lugar', () => {
  it('Fotos, Datos, Servicios e Historia; al ser la única, también lo del inmueble', async () => {
    mockContratos = [contratoListaEjemplo({ id: 'c1', unidad_id: 'u1' })];
    const { raiz } = await renderizarPantalla(<LugarUnidad />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(50);
    });
    expect(puertas(raiz)).toEqual(['fotos', 'datos', 'servicios', 'historia']);
    await pulsar(raiz, 'Servicios');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]/servicios',
      params: { id: 'i1', unidadId: 'u1' },
    });
    await pulsar(raiz, 'Historia');
    expect(mockPush.mock.lastCall?.[0]).toMatchObject({ params: { id: 'c1' } });
    await pulsar(raiz, 'Datos del inmueble');
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/inmueble/[id]/editar', params: { id: 'i1' } });
  });

  it('sin contrato no hay historia; con más unidades, el inmueble se edita desde su pantalla', async () => {
    mockGet.mockResolvedValue(
      inmuebleEjemplo({ unidades: [unidadEjemplo(), unidadEjemplo({ id: 'u2', nombre: 'Apto 303' })] }),
    );
    const { raiz } = await renderizarPantalla(<LugarUnidad />);
    expect(puertas(raiz)).not.toContain('historia');
    expect(hayBoton(raiz, 'Datos del inmueble')).toBe(false);
  });
});

describe('Nueva unidad', () => {
  it('campos, vivienda por defecto, teclados numéricos y cómo seguir con las fotos', async () => {
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    expect(mockGet).toHaveBeenCalledWith('/inmuebles/i1');
    expect(respuestaDe(raiz, '¿Para qué se usa?')).toBe('Vivienda');
    for (const tipo of ['Apartamento', 'Casa', 'Local', 'Parqueadero', 'Habitación']) {
      expect(porEtiqueta(raiz, tipo)).toHaveLength(1);
    }
    expect(campoDe(raiz, 'Área en m²')?.props.keyboardType).toBe('decimal-pad');
    for (const c of ['Habitaciones', 'Baños', 'Personas']) {
      expect(campoDe(raiz, c)?.props.keyboardType).toBe('number-pad');
    }
    expect(hayBoton(raiz, 'Poner las fotos ahora')).toBe(true);
    expect(hayBoton(raiz, 'Tomar foto')).toBe(false);
  });

  it('residencial: envía todo, con el canon en centavos enteros, y vuelve al detalle', async () => {
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    await llenarResidencial(raiz);
    await cambiar(raiz, '¿Acepta mascotas?');
    await tocar(raiz, 'Sí, acepta mascotas');
    expect(respuestaDe(raiz, '¿Acepta mascotas?')).toBe('Sí');

    await pulsar(raiz, 'Guardar');
    await esperar();

    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith('/inmuebles/i1/unidades', {
      nombre: 'Apto 101',
      tipo: 'APARTAMENTO',
      uso_permitido: 'RESIDENCIAL',
      canon_base_centavos: 120_000_000,
      metros_cuadrados: 58.5,
      numero_habitaciones: 2,
      numero_banos: 1,
      ocupantes_maximos: 4,
      acepta_mascotas: true,
    }, {
      encabezados: { 'Idempotency-Key': expect.any(String) },
    });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('«Poner las fotos ahora» la guarda igual y sigue en las fotos de la nueva', async () => {
    mockPost.mockResolvedValue(unidadEjemplo({ id: 'nueva' }));
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    await llenarResidencial(raiz);
    await pulsar(raiz, 'Poner las fotos ahora');
    await esperar();
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]/fotos',
      params: { id: 'i1', unidadId: 'nueva' },
    });
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('comercial: oculta los campos residenciales y no los envía (mascotas en false)', async () => {
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    await cambiar(raiz, '¿Para qué se usa?');
    await tocar(raiz, 'Comercio');
    expect(campoDe(raiz, 'Área en m²')).toBeUndefined();
    expect(campoDe(raiz, 'Habitaciones')).toBeUndefined();

    await escribirEn(raiz, '¿Cómo la llamas?', 'Local 1');
    await escribirEn(raiz, 'Arriendo que pides', '3000000');
    await pulsar(raiz, 'Guardar');
    await esperar();

    expect(mockPost).toHaveBeenCalledWith('/inmuebles/i1/unidades', {
      nombre: 'Local 1',
      tipo: 'APARTAMENTO',
      uso_permitido: 'COMERCIAL',
      canon_base_centavos: 300_000_000,
      acepta_mascotas: false,
    }, {
      encabezados: { 'Idempotency-Key': expect.any(String) },
    });
  });

  it('elegir Local o Parqueadero sugiere Comercial (y se puede volver a cambiar)', async () => {
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    await tocar(raiz, 'Local');
    expect(respuestaDe(raiz, '¿Para qué se usa?')).toBe('Comercio');
    await cambiar(raiz, '¿Para qué se usa?');
    await tocar(raiz, 'Vivienda');
    expect(respuestaDe(raiz, '¿Para qué se usa?')).toBe('Vivienda');
    await tocar(raiz, 'Parqueadero');
    expect(respuestaDe(raiz, '¿Para qué se usa?')).toBe('Comercio');
  });

  it('residencial incompleta: errores locales y ninguna petición', async () => {
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    await escribirEn(raiz, '¿Cómo la llamas?', 'Apto');
    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(mockPost).not.toHaveBeenCalled();
    const todo = textosDe(raiz).join('|');
    expect(todo).toContain('Escribe el arriendo.');
    expect(todo).toContain('Escribe el área');
  });

  it('inmueble sin estrato + uso Residencial: avisa antes de enviar y ofrece Editar inmueble', async () => {
    mockGet.mockResolvedValue(inmuebleEjemplo({ estrato: null }));
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    expect(textosDe(raiz)).toContain('Este inmueble no tiene estrato');
    expect(textosDe(raiz)).toContain('Ponle el estrato para agregar aquí una vivienda.');
    await pulsar(raiz, 'Editar inmueble');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]/editar',
      params: { id: 'i1' },
    });
    await tocar(raiz, 'Comercio');
    expect(textosDe(raiz).join('|')).not.toContain('no tiene estrato');
  });

  it('con estrato no hay aviso', async () => {
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    expect(textosDe(raiz).join('|')).not.toContain('no tiene estrato');
  });

  it.each([
    [
      new ErrorApi({ status: 400, codigo: 'ESTRATO_REQUERIDO', mensaje: 'x' }),
      'Debes indicar el estrato del inmueble.',
    ],
    [
      new ErrorApi({
        status: 400,
        codigo: 'CAMPOS_RESIDENCIALES_REQUERIDOS',
        mensaje: 'x',
        detalles: ['metros_cuadrados es obligatorio'],
      }),
      'Para una unidad residencial debes indicar área, habitaciones, baños y ocupantes.',
    ],
    [new ErrorSinConexion(), 'No hay conexión a internet. Revisa tu red e inténtalo de nuevo.'],
  ])('error del servidor: lo muestra claro y no navega', async (error, mensaje) => {
    mockPost.mockRejectedValue(error);
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    await llenarResidencial(raiz);
    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(textosDe(raiz)).toContain(mensaje);
    expect(mockBack).not.toHaveBeenCalled();
    expect(hayBoton(raiz, 'Guardar')).toBe(true);
  });

  it('un segundo toque mientras envía no duplica la unidad', async () => {
    let terminar!: (v: unknown) => void;
    mockPost.mockReturnValue(new Promise((r) => (terminar = r)));
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    await tocar(raiz, 'Local');
    await escribirEn(raiz, '¿Cómo la llamas?', 'L');
    await escribirEn(raiz, 'Arriendo que pides', '1000');
    await pulsar(raiz, 'Guardar');
    await act(async () => botonDe(raiz, 'Guardando…').props.onPress());
    expect(mockPost).toHaveBeenCalledTimes(1);
    await act(async () => terminar(unidadEjemplo()));
    await esperar();
  });

  it('inmueble inexistente: "No encontrado"', async () => {
    mockGet.mockRejectedValue(new ErrorApi({ status: 404, codigo: 'NO_ENCONTRADO', mensaje: 'x' }));
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    expect(textosDe(raiz)).toContain('No encontrado');
  });
});

describe('Editar unidad', () => {
  it('precarga los datos y muestra el canon formateado', async () => {
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    expect(textosDe(raiz)).toContain('Todavía está libre');
    expect(respuestaDe(raiz, 'Nombre')).toBe('Apto 302');
    expect(respuestaDe(raiz, 'Arriendo que pides')).toBe('$1.800.000');
    expect(respuestaDe(raiz, 'Área')).toBe('58,5 m²');
    expect(respuestaDe(raiz, 'Para cuántas personas')).toBe('4');
    expect(respuestaDe(raiz, '¿Qué es?')).toBe('Apartamento');
    expect(respuestaDe(raiz, '¿Para qué se usa?')).toBe('Vivienda');
    // Nada abierto: todo está respondido.
    expect(raiz.root.findAllByType(TextInput)).toHaveLength(0);
    await cambiar(raiz, 'Arriendo que pides');
    expect(campoDe(raiz, 'Arriendo que pides')?.props.value).toBe('1.800.000');
  });

  it('con contrato, el arriendo, el tipo y el uso no se cambian aquí y dice dónde', async () => {
    mockContratos = [
      contratoListaEjemplo({ unidad_id: 'u1', canon_centavos: 130_000_000 }),
    ];
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    expect(textosDe(raiz)).toContain('El arriendo de Camilo es $1.300.000. Se cambia desde su contrato.');
    for (const p of ['Arriendo que pides', '¿Qué es?', '¿Para qué se usa?']) {
      expect(respuestaDe(raiz, p)).toBeUndefined();
      expect(textosDe(raiz)).not.toContain(p);
    }
    expect(respuestaDe(raiz, 'Nombre')).toBe('Apto 302');
  });

  it('lo que falta queda abierto y se puede guardar otra cosa sin responderlo', async () => {
    mockGet.mockResolvedValue(inmuebleEjemplo({ unidades: [unidadPrincipalNueva({ id: 'u1' })] }));
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    for (const c of ['Arriendo que pides', 'Área en m²', 'Personas', 'Habitaciones', 'Baños']) {
      expect(campoDe(raiz, c)).toBeDefined();
    }
    await escribirEn(raiz, 'Baños', '2');
    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(mockPatch).toHaveBeenCalledWith('/inmuebles/i1/unidades/u1', { numero_banos: 2 });
  });

  it('borrar un dato que ya estaba no se acepta: queda abierto con su error', async () => {
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    await cambiar(raiz, 'Área');
    await escribirEn(raiz, 'Área en m²', '');
    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(mockPatch).not.toHaveBeenCalled();
    expect(textosDe(raiz).join('|')).toContain('Escribe el área');
  });

  it('envía SOLO el campo que cambió', async () => {
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    await cambiar(raiz, 'Nombre');
    await escribirEn(raiz, 'Nombre', 'Apto 303');
    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(mockPatch).toHaveBeenCalledWith('/inmuebles/i1/unidades/u1', { nombre: 'Apto 303' });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('sin cambios no envía nada', async () => {
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(mockPatch).not.toHaveBeenCalled();
    expect(textosDe(raiz)).toContain('No hiciste ningún cambio.');
  });

  it('comercial → residencial envía el uso y los CUATRO campos residenciales', async () => {
    mockGet.mockResolvedValue(
      inmuebleEjemplo({
        unidades: [
          unidadEjemplo({
            tipo: 'LOCAL',
            uso_permitido: 'COMERCIAL',
            metros_cuadrados: null,
            numero_habitaciones: null,
            numero_banos: null,
            ocupantes_maximos: null,
            acepta_mascotas: false,
          }),
        ],
      }),
    );
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    expect(campoDe(raiz, 'Área en m²')).toBeUndefined();
    await cambiar(raiz, '¿Para qué se usa?');
    await tocar(raiz, 'Vivienda');
    await escribirEn(raiz, 'Área en m²', '40');
    await escribirEn(raiz, 'Habitaciones', '1');
    await escribirEn(raiz, 'Baños', '1');
    await escribirEn(raiz, 'Personas', '2');

    await pulsar(raiz, 'Guardar');
    await esperar();

    expect(mockPatch).toHaveBeenCalledWith('/inmuebles/i1/unidades/u1', {
      uso_permitido: 'RESIDENCIAL',
      metros_cuadrados: 40,
      numero_habitaciones: 1,
      numero_banos: 1,
      ocupantes_maximos: 2,
    });
  });

  it('la unidad principal "Por completar": al completar los 4 datos se envían y se vuelve', async () => {
    mockGet.mockResolvedValue(inmuebleEjemplo({ unidades: [unidadPrincipalNueva({ id: 'u1' })] }));
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    // Los cuatro campos son independientes. Un act entrega las cuatro ediciones
    // sin ceder cuatro veces al scheduler de React bajo la carga de la suite.
    await act(async () => {
      for (const [etiqueta, valor] of [
        ['Área en m²', '50'],
        ['Habitaciones', '2'],
        ['Baños', '1'],
        ['Personas', '3'],
      ]) {
        const campo = campoDe(raiz, etiqueta);
        if (!campo) throw new Error(`No hay un campo "${etiqueta}"`);
        campo.props.onChangeText(valor);
      }
    });
    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(mockPatch).toHaveBeenCalledWith('/inmuebles/i1/unidades/u1', {
      metros_cuadrados: 50,
      numero_habitaciones: 2,
      numero_banos: 1,
      ocupantes_maximos: 3,
    });
  });

  it('409 UNIDAD_CON_CONTRATO_ACTIVO: muestra su mensaje', async () => {
    mockPatch.mockRejectedValue(
      new ErrorApi({ status: 409, codigo: 'UNIDAD_CON_CONTRATO_ACTIVO', mensaje: 'texto' }),
    );
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    await cambiar(raiz, '¿Qué es?');
    await tocar(raiz, 'Casa');
    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(textosDe(raiz)).toContain(
      'La unidad tiene un contrato activo y esta acción no se puede hacer.',
    );
    expect(textosDe(raiz)).toContain('Detalle técnico: HTTP 409 · UNIDAD_CON_CONTRATO_ACTIVO');
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('unidad inexistente en ese inmueble: "No encontrado"', async () => {
    mockParams = { id: 'i1', unidadId: 'otra' };
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    expect(textosDe(raiz)).toContain('No encontrado');
  });
});

describe('Eliminar unidad', () => {
  it('pide confirmación (no se puede deshacer); cancelar no borra', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    await pulsar(raiz, 'Eliminar unidad');
    expect(alerta).toHaveBeenCalledTimes(1);
    const [titulo, mensaje, botones] = alerta.mock.calls[0];
    expect(titulo).toBe('Eliminar unidad');
    expect(mensaje).toContain('no se puede deshacer');
    expect(botones?.map((b) => b.text)).toEqual(['Cancelar', 'Eliminar']);
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('al confirmar elimina y vuelve al edificio, sin dejar el detalle eliminado', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    await pulsar(raiz, 'Eliminar unidad');
    await act(async () => alerta.mock.calls[0][2]?.[1].onPress?.());
    await esperar();
    expect(mockDelete).toHaveBeenCalledWith('/inmuebles/i1/unidades/u1');
    expect(mockDismissTo).toHaveBeenCalledWith({ pathname: '/inmueble/[id]', params: { id: 'i1' } });
  });

  it('409 con texto sin código: muestra el texto del servidor', async () => {
    const texto = 'No se puede eliminar: esta unidad tiene contratos asociados';
    mockDelete.mockRejectedValue(
      new ErrorApi({ status: 409, codigo: 'CONFLICTO', mensaje: texto }),
    );
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    await pulsar(raiz, 'Eliminar unidad');
    await act(async () => alerta.mock.calls[0][2]?.[1].onPress?.());
    await esperar();
    expect(textosDe(raiz)).toContain(texto);
    expect(mockBack).not.toHaveBeenCalled();
  });
});

describe('Foto de la unidad', () => {
  // La foto de la lista está en Fotos, con las del lugar.
  const conFicha = (inmueble = inmuebleEjemplo()) =>
    mockGet.mockImplementation(async (ruta: string) =>
      ruta.endsWith('/ficha')
        ? { unidad_id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO', uso_permitido: 'RESIDENCIAL', datos: {}, fotos: [{ id: 'f1', espacio: 'Sala', orden: 1, visible: true, foto_url: null }], faltan: [] }
        : inmueble,
    );
  beforeEach(() => conFicha());
  it('sube con el cargador (foto-principal), muestra la vista previa y refresca', async () => {
    let terminar!: (v: unknown) => void;
    mockElegir.mockResolvedValue({ tipo: 'elegida', archivo: FOTO });
    mockSubir.mockReturnValue(new Promise((r) => (terminar = r)));
    const { raiz } = await renderizarPantalla(<FotosUnidad />);

    await pulsar(raiz, 'Poner foto');
    await pulsar(raiz, 'Elegir de la galería');

    expect(mockSubir).toHaveBeenCalledWith(
      '/inmuebles/i1/unidades/u1/foto-principal',
      'foto',
      FOTO,
    );
    expect(imagenes(raiz)[0].props.source).toMatchObject({ uri: FOTO.uri });
    expect(textosDe(raiz)).toContain('Subiendo foto…');
    const antes = mockGet.mock.calls.length;

    await act(async () => terminar(unidadEjemplo()));
    await esperar();
    expect(textosDe(raiz)).not.toContain('Subiendo foto…');
    expect(mockGet.mock.calls.length).toBeGreaterThan(antes);
  });

  it('si falla: mensaje, Detalle técnico y Reintentar con la misma foto', async () => {
    mockElegir.mockResolvedValue({ tipo: 'elegida', archivo: FOTO });
    mockSubir
      .mockRejectedValueOnce(new ErrorSinConexion(new Error('Network request failed')))
      .mockResolvedValue(unidadEjemplo());
    const { raiz } = await renderizarPantalla(<FotosUnidad />);

    await pulsar(raiz, 'Poner foto');
    await pulsar(raiz, 'Elegir de la galería');
    await esperar();
    expect(textosDe(raiz)).toContain(
      'No pudimos subir la foto. Revisa tu conexión e inténtalo de nuevo.',
    );
    expect(textosDe(raiz)).toContain(
      'Detalle técnico: Sin respuesta · Error: Network request failed',
    );

    await pulsar(raiz, 'Reintentar');
    await esperar();
    expect(mockSubir).toHaveBeenCalledTimes(2);
    expect(mockSubir).toHaveBeenLastCalledWith(
      '/inmuebles/i1/unidades/u1/foto-principal',
      'foto',
      FOTO,
    );
    expect(textosDe(raiz).join('|')).not.toContain('Detalle técnico');
  });

  it('la imagen de la unidad usa una clave de caché estable con prefijo "unidad:"', async () => {
    mockGet.mockResolvedValue(
      inmuebleEjemplo({
        unidades: [
          unidadEjemplo({
            foto_principal_url: 'https://b.test/s/inmuebles/i1/unidades/u1.jpg?token=A',
          }),
        ],
      }),
    );
    const { raiz } = await renderizarPantalla(<FotosUnidad />);
    const fuente = imagenes(raiz)[0].props.source;
    expect(fuente.cacheKey).toContain('unidad:u1');
    expect(fuente.cacheKey).not.toContain('token');
  });
});

describe('Duplicar unidad (R2-A)', () => {
  it('desde la unidad, "Copiar a otra unidad igual" abre la nueva unidad del mismo inmueble con ?desde=', async () => {
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    await pulsar(raiz, 'Copiar a otra unidad igual');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]/unidad/nueva',
      params: { id: 'i1', desde: 'u1' },
    });
  });

  it('la nueva unidad llega con todo copiado salvo el nombre (vacío y enfocado) y sin foto', async () => {
    mockParams = { id: 'i1', desde: 'u1' };
    mockGet.mockResolvedValue(
      inmuebleEjemplo({
        unidades: [unidadEjemplo({ foto_principal_url: 'https://firmada/u1' })],
      }),
    );
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    const nombre = campoDe(raiz, '¿Cómo la llamas?');
    expect(nombre?.props.value).toBe('');
    expect(nombre?.props.autoFocus).toBe(true);
    for (const [pregunta, respuesta] of [
      ['Arriendo que pides', '$1.800.000'],
      ['Área', '58,5 m²'],
      ['Habitaciones', '2'],
      ['Baños', '2'],
      ['Para cuántas personas', '4'],
      ['¿Acepta mascotas?', 'Sí'],
      ['¿Qué es?', 'Apartamento'],
      ['¿Para qué se usa?', 'Vivienda'],
    ]) {
      expect(respuestaDe(raiz, pregunta)).toBe(respuesta);
    }
    // La foto no se copia: la nueva unidad no muestra ninguna imagen.
    expect(imagenes(raiz)).toHaveLength(0);
    expect(textosDe(raiz).join(' ')).toContain('Apto 302');
  });

  it('al guardar es una creación normal con los valores copiados y el nombre nuevo', async () => {
    mockParams = { id: 'i1', desde: 'u1' };
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    await escribirEn(raiz, '¿Cómo la llamas?', 'Apto 303');
    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith('/inmuebles/i1/unidades', {
      nombre: 'Apto 303',
      tipo: 'APARTAMENTO',
      uso_permitido: 'RESIDENCIAL',
      canon_base_centavos: 180_000_000,
      metros_cuadrados: 58.5,
      numero_habitaciones: 2,
      numero_banos: 2,
      ocupantes_maximos: 4,
      acepta_mascotas: true,
    }, {
      encabezados: { 'Idempotency-Key': expect.any(String) },
    });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('sin nombre no se envía (misma validación de siempre)', async () => {
    mockParams = { id: 'i1', desde: 'u1' };
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('una unidad comercial se copia comercial (sin los campos residenciales)', async () => {
    mockParams = { id: 'i1', desde: 'u9' };
    mockGet.mockResolvedValue(
      inmuebleEjemplo({
        unidades: [
          unidadEjemplo({
            id: 'u9',
            nombre: 'Local 1',
            tipo: 'LOCAL',
            uso_permitido: 'COMERCIAL',
            canon_base_centavos: 250_000_000,
            metros_cuadrados: null,
            numero_habitaciones: null,
            numero_banos: null,
            ocupantes_maximos: null,
            acepta_mascotas: false,
          }),
        ],
      }),
    );
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    await escribirEn(raiz, '¿Cómo la llamas?', 'Local 2');
    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(mockPost).toHaveBeenCalledWith('/inmuebles/i1/unidades', {
      nombre: 'Local 2',
      tipo: 'LOCAL',
      uso_permitido: 'COMERCIAL',
      canon_base_centavos: 250_000_000,
      acepta_mascotas: false,
    }, {
      encabezados: { 'Idempotency-Key': expect.any(String) },
    });
  });

  it('si la unidad a duplicar ya no está, avisa y deja el formulario vacío', async () => {
    mockParams = { id: 'i1', desde: 'no-existe' };
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    expect(textosDe(raiz).join(' ')).toContain('No encontramos la unidad para copiar');
    expect(campoDe(raiz, 'Arriendo que pides')?.props.value).toBe('');
  });

  it('el botón principal queda fijo abajo en la nueva unidad (formulario largo)', async () => {
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    const barra = raiz.root.findByProps({ testID: 'accion-fija' });
    expect(barra.findAll((n) => n.props.children === 'Guardar').length).toBeGreaterThan(0);
  });
});

/** R4-E: el botón vive en la barra fija, no en el contenido que se desplaza. */
const enBarraFija = (raiz: Raiz, titulo: string) => {
  const barras = raiz.root.findAll((n) => n.props.testID === 'accion-fija');
  if (barras.length === 0) return false;
  const desplazable = raiz.root.findAll((n) => n.props.keyboardShouldPersistTaps === 'handled')[0];
  const tiene = (n: (typeof barras)[number]) =>
    n.findAll((h) => h.props.children === titulo).length > 0;
  return tiene(barras[0]) && !tiene(desplazable);
};
const encabezadosDe = (raiz: Raiz) =>
  raiz.root
    .findAll((n) => n.props.accessibilityRole === 'header' && typeof n.props.children === 'string')
    .map((n) => n.props.children as string);

describe('Formulario de unidad: rediseño (R4-E)', () => {
  it('nueva: secciones con encabezado; Comercio oculta lo de vivienda', async () => {
    const { raiz } = await renderizarPantalla(<NuevaUnidad />);
    await esperar();
    expect(encabezadosDe(raiz)).toEqual(
      expect.arrayContaining(['Agrega una unidad', '¿Qué es?']),
    );
    expect(respuestaDe(raiz, '¿Acepta mascotas?')).toBe('No');
    await tocar(raiz, 'Local');
    expect(respuestaDe(raiz, '¿Acepta mascotas?')).toBeUndefined();
    expect(campoDe(raiz, 'Personas')).toBeUndefined();
  });

  it('editar: «Guardar» en la barra fija; copiar y eliminar siguen ahí, y la foto ampliable en Fotos', async () => {
    mockParams = { id: 'i1', unidadId: 'u1' };
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    await esperar();
    expect(enBarraFija(raiz, 'Guardar')).toBe(true);
    expect(encabezadosDe(raiz)).toContain('Datos');
    expect(hayBoton(raiz, 'Eliminar unidad')).toBe(true);
    expect(hayBoton(raiz, 'Copiar a otra unidad igual')).toBe(true);
    const fotos = await renderizarPantalla(<FotosUnidad />);
    expect(fotos.raiz.root.findAll((n) => n.props.ampliable === true).length).toBeGreaterThan(0);
  });

  it('editar sin cambios: no llama al servidor', async () => {
    const { raiz } = await renderizarPantalla(<EditarUnidad />);
    await esperar();
    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(mockPatch).not.toHaveBeenCalled();
  });
});
