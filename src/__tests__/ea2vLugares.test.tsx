// EA2-V, los lugares: con la respuesta perdida nada queda dos veces, y el avalúo no dice un tope que no es suyo.
import { Alert } from 'react-native';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import NuevoInmueble from '../../app/(arrendador)/inmueble/nuevo';
import NuevaUnidad from '../../app/(arrendador)/inmueble/[id]/unidad/nueva';
import DatosDeLaUnidad from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/editar';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { navegacion } from '../pruebas/navegacion';
import { cambiar, campoDe, escribirEn, pulsar, textosDe } from '../pruebas/pantallas';
import { servidor } from '../pruebas/servidor';
import type { Inmueble } from '../api/inmuebles';

jest.mock('expo-router', () => jest.requireActual('../pruebas/navegacion').routerFalso);
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: jest.requireActual('../pruebas/servidor').servidor.api,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const { abrir, cerrar } = caminos({
  '/inmueble/nuevo': ['arrendador', NuevoInmueble],
  '/inmueble/[id]/unidad/nueva': ['arrendador', NuevaUnidad],
  '/inmueble/[id]/unidad/[unidadId]/editar': ['arrendador', DatosDeLaUnidad],
});
const calma = () => act(async () => void (await new Promise((r) => setTimeout(r, 15))));
const tocar = async (raiz: ReactTestRenderer, que: string) => {
  await pulsar(raiz, que);
  await calma();
};
const elegir = async (raiz: ReactTestRenderer, etiqueta: string) => {
  const nodo = raiz.root.findAll(
    (n) => (n.props.testID === etiqueta || n.props.accessibilityLabel === etiqueta) && typeof n.props.onPress === 'function',
  )[0];
  await act(async () => nodo.props.onPress());
};
/** El servidor lo guarda, pero la respuesta no llega. */
const sePierde = (guardar: () => void) => () => {
  guardar();
  throw new ErrorSinConexion();
};

beforeEach(() => {
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(ruta, respuesta);
});
afterEach(cerrar);

const base = (RUTAS_DE_EJEMPLO['GET /inmuebles'] as Inmueble[])[0];

describe('un inmueble nuevo', () => {
  async function llenar(raiz: ReactTestRenderer) {
    await elegir(raiz, 'clase-local');
    await escribirEn(raiz, 'Dirección', 'Calle 100 # 7-21');
    await escribirEn(raiz, 'Matrícula inmobiliaria', '50C-777');
    if (!campoDe(raiz, 'Ciudad')) await cambiar(raiz, 'Ciudad');
    await escribirEn(raiz, 'Ciudad', 'Bogotá');
  }
  it('quedó creado y la respuesta se perdió: sigue con ese y no manda otro', async () => {
    const lista: Inmueble[] = [base];
    servidor.cuando('GET /inmuebles', () => lista);
    servidor.cuando(
      'POST /inmuebles',
      sePierde(() => lista.push({ ...base, id: 'nuevo', direccion: 'Calle 100 # 7-21', matricula_inmobiliaria: '50C-777', ciudad: 'Bogotá', creado_en: new Date().toISOString() })),
    );
    const raiz = await abrir('/inmueble/nuevo');
    await llenar(raiz);
    await tocar(raiz, 'Guardar');
    expect(navegacion.replace).toHaveBeenCalledWith({ pathname: '/inmueble/[id]', params: { id: 'nuevo' } });
    expect(servidor.hechas('POST /inmuebles')).toHaveLength(1);
  });
  it('no quedó: lo dice, y al tocar otra vez sí lo crea', async () => {
    servidor.cuando('GET /inmuebles', [base]);
    servidor.cuando('POST /inmuebles', new ErrorSinConexion());
    const raiz = await abrir('/inmueble/nuevo');
    await llenar(raiz);
    await tocar(raiz, 'Guardar');
    expect(navegacion.replace).not.toHaveBeenCalled();
    servidor.cuando('POST /inmuebles', { ...base, id: 'nuevo' });
    await tocar(raiz, 'Guardar');
    expect(navegacion.replace).toHaveBeenCalled();
  });
  it('sin saber cuáles tenía, uno viejo con la misma dirección no pasa por el nuevo', async () => {
    const viejo: Inmueble = { ...base, id: 'viejo', direccion: 'Calle 100 # 7-21', matricula_inmobiliaria: '50C-777', ciudad: 'Bogotá' };
    servidor.cuando('GET /inmuebles', new ErrorSinConexion());
    servidor.cuando('POST /inmuebles', new ErrorSinConexion());
    const raiz = await abrir('/inmueble/nuevo');
    await llenar(raiz);
    servidor.cuando('GET /inmuebles', [viejo]);
    await tocar(raiz, 'Guardar');
    expect(navegacion.replace).not.toHaveBeenCalled();
    expect(servidor.hechas(`PATCH /inmuebles/viejo/unidades/${base.unidades[0].id}`)).toHaveLength(0);
  });
  it('un avalúo de más de $21 millones no sale como error', async () => {
    const raiz = await abrir('/inmueble/nuevo');
    await tocar(raiz, 'Poner el avalúo');
    await escribirEn(raiz, 'Avalúo catastral', '200000000');
    expect(textosDe(raiz).join(' ')).not.toContain('se puede guardar hasta');
  });
});

it('una unidad nueva con la respuesta perdida queda una sola', async () => {
  const casa: Inmueble = { ...base, estrato: 3 };
  servidor.cuando(`GET /inmuebles/${base.id}`, () => casa);
  servidor.cuando(
    `POST /inmuebles/${base.id}/unidades`,
    sePierde(() => void (casa.unidades = [...casa.unidades, { ...casa.unidades[0], id: 'u-nueva', nombre: 'Parqueadero 7' }])),
  );
  const raiz = await abrir({ pathname: '/inmueble/[id]/unidad/nueva', params: { id: base.id } });
  await elegir(raiz, 'Parqueadero').catch(() => elegir(raiz, 'Parqueo'));
  await escribirEn(raiz, '¿Cómo la llamas?', 'Parqueadero 7');
  await escribirEn(raiz, 'Arriendo que pides', '200000');
  await tocar(raiz, 'Guardar');
  expect(servidor.hechas(`POST /inmuebles/${base.id}/unidades`)).toHaveLength(1);
  expect(navegacion.back.mock.calls.length + navegacion.replace.mock.calls.length).toBe(1);
});

it('borrar una unidad que ya se había borrado sin que llegara la respuesta: vuelve al inmueble', async () => {
  const alerta = jest.spyOn(Alert, 'alert').mockImplementation((_, __, botones) => void botones?.at(-1)?.onPress?.());
  const unidadId = base.unidades[0].id;
  servidor.cuando(`GET /inmuebles/${base.id}`, base);
  const ruta = `DELETE /inmuebles/${base.id}/unidades/${unidadId}`;
  servidor.cuando(ruta, new ErrorSinConexion());
  const raiz = await abrir({ pathname: '/inmueble/[id]/unidad/[unidadId]/editar', params: { id: base.id, unidadId } });
  await tocar(raiz, 'Eliminar unidad');
  expect(navegacion.dismissTo).not.toHaveBeenCalled();
  servidor.cuando(ruta, new ErrorApi({ status: 404, codigo: 'NO_ENCONTRADO', mensaje: 'x' }));
  await tocar(raiz, 'Eliminar unidad');
  expect(navegacion.dismissTo).toHaveBeenCalledWith({ pathname: '/inmueble/[id]', params: { id: base.id } });
  alerta.mockRestore();
});
