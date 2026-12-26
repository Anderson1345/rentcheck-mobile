// EA2 B4: la entrega y la devolución, desde armarla hasta aceptarla con notas, una versión nueva y la comparación.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import ActaArrendador from '../../app/(arrendador)/contrato/[id]/acta';
import CompararArrendador from '../../app/(arrendador)/contrato/[id]/comparar';
import Armar from '../../app/(arrendador)/contrato/[id]/entrega';
import Inventario from '../../app/(arrendador)/contrato/[id]/inventario';
import ActaInquilino from '../../app/(inquilino)/mi-contrato/[id]/acta';
import Fotos from '../../app/(inquilino)/mi-contrato/[id]/fotos';
import { borrarNotas, guardarNotas, leerNotas } from '../entrega/notas';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { actaEa2, fallo, fotoDeActaEa2 } from '../pruebas/datosEa2';
import { contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { escribirEn, pulsar } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { servidor } from '../pruebas/servidor';

jest.mock('expo-router', () => jest.requireActual('../pruebas/navegacion').routerFalso);
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: jest.requireActual('../pruebas/servidor').servidor.api,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v6/vibrar', () => ({
  vibrarExito: jest.fn(),
  vibrarAdvertencia: jest.fn(),
}));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
const mockGuardado = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockGuardado.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockGuardado.set(k, v),
  deleteItemAsync: async (k: string) => void mockGuardado.delete(k),
}));
jest.mock('../utilidades/foto', () => ({
  ...jest.requireActual('../utilidades/foto'),
  elegirFoto: async () => ({ tipo: 'elegida', archivo: { uri: 'file:///mia.jpg' } }),
}));
jest.mock('../utilidades/comprobante', () => ({
  ...jest.requireActual('../utilidades/comprobante'),
  prepararFoto: async () => ({
    uri: 'file:///lista.jpg',
    name: 'foto.jpg',
    type: 'image/jpeg',
    nombreVisible: 'Foto',
  }),
}));
jest.setTimeout(30_000);

const { abrir, tocar, textos, cerrar, nodo, espera } = caminos({
  '/contrato/[id]/inventario': ['arrendador', Inventario],
  '/contrato/[id]/entrega': ['arrendador', Armar],
  '/contrato/[id]/acta': ['arrendador', ActaArrendador],
  '/contrato/[id]/comparar': ['arrendador', CompararArrendador],
  '/mi-contrato/[id]/fotos': ['inquilino', Fotos],
  '/mi-contrato/[id]/acta': ['inquilino', ActaInquilino],
});

const SUYAS = 'GET /contratos/c1/entrega';
const MIAS = 'GET /inquilino/contratos/c1/entrega';
const GUARDAR = 'PATCH /contratos/c1/entrega/ENTREGA';
const ENVIAR = 'POST /contratos/c1/entrega/ENTREGA/enviar';
const ACEPTAR = 'POST /inquilino/contratos/c1/entrega/actas/v1/aceptar';
const deQuienArrienda = (pantalla: string, params: Record<string, string> = {}) => ({
  pathname: `/contrato/[id]/${pantalla}`,
  params: { id: 'c1', ...params },
});
const mia = (params: Record<string, string> = {}) => ({
  pathname: '/mi-contrato/[id]/acta',
  params: { id: 'c1', actaId: 'v1', ...params },
});
const cuerpos = (ruta: string) => servidor.hechas(ruta).map((l) => l.cuerpo);
const foto = (id: string, zona: string) => ({
  ...fotoDeActaEa2(id, zona),
  contrato_id: 'c1',
  unidad_id: 'u1',
  momento: 'ENTREGA',
});
const entiendo = (raiz: ReactTestRenderer) =>
  act(async () =>
    raiz.root
      .findAll((n) => n.props.testID === 'casilla-entiendo' && n.props.onCambiar)[0]
      .props.onCambiar(true),
  );

beforeEach(async () => {
  fijarReloj();
  await borrarNotas();
  mockGuardado.clear();
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO))
    servidor.cuando(ruta, respuesta);
  servidor
    .cuando('GET /contratos/c1', contratoDeServicios.arrendador)
    .cuando('GET /inquilino/contratos/c1', {
      ...contratoDeServicios.inquilino,
      fotos_entrega: [foto('f1', 'Sala')],
    })
    .cuando('GET /contratos/c1/fotos-inventario?momento=ENTREGA', [
      foto('f1', 'Sala'),
      foto('f2', 'Cocina'),
    ])
    .cuando(SUYAS, { actas: [] })
    .cuando(MIAS, { actas: [actaEa2()] })
    .cuando('GET /contratos/c1/entrega/actas/v1', actaEa2())
    .cuando('GET /inquilino/contratos/c1/entrega/actas/v1', actaEa2());
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

describe('quien arrienda la arma y la envía', () => {
  it('de las fotos se pasa a revisar; con un servidor viejo queda «Terminar» como antes', async () => {
    let raiz = await abrir(deQuienArrienda('inventario'));
    await tocar(raiz, 'revisar-y-enviar');
    expect(navegacion.push).toHaveBeenCalledWith(
      deQuienArrienda('entrega', { momento: 'ENTREGA' }),
    );
    servidor.cuando(SUYAS, fallo('NO_ENCONTRADO', undefined, 404));
    raiz = await abrir(deQuienArrienda('inventario'));
    expect(nodo(raiz, 'revisar-y-enviar', 'onPress')).toBeUndefined();
    expect(textos(raiz)).toContain('Terminar');
  });

  it('guarda los datos y la envía una sola vez aunque toquen dos', async () => {
    servidor.cuando(GUARDAR, actaEa2({ estado: 'EN_ARMADO' })).cuando(ENVIAR, actaEa2());
    const raiz = await abrir(deQuienArrienda('entrega', { momento: 'ENTREGA' }));
    expect(textos(raiz)).toContain('2 fotos');
    await escribirEn(raiz, 'Agua', '01482');
    await act(async () => {
      const enviar = raiz.root.findAll(
        (n) => n.props.titulo === 'Enviar a Julián' && n.props.onPress,
      )[0];
      enviar.props.onPress();
      enviar.props.onPress();
    });
    expect(cuerpos(GUARDAR)).toEqual([
      {
        juegos_de_llaves: 1,
        lectura_agua: '01482',
        lectura_luz: null,
        lectura_gas: null,
        observacion: null,
      },
    ]);
    expect(servidor.hechas(ENVIAR)).toHaveLength(1);
    expect(textos(raiz)).toContain('Si no responde, no cuenta como aceptada');
  });

  it('otra versión parte de lo que ya estaba y deja a la vista lo que respondieron', async () => {
    const respondida = actaEa2({
      estado: 'ACEPTADA_CON_NOTAS',
      respondida_en: '2026-08-16T15:00:00.000Z',
      fotos: [
        fotoDeActaEa2('f1', 'Sala', { comentario: 'Sin comentarios' }),
        fotoDeActaEa2('f2', 'Cocina', {
          notas: [
            {
              texto: 'El mesón tiene una grieta',
              foto_propia_id: null,
              creada_en: '2026-08-16T15:00:00.000Z',
            },
          ],
        }),
      ],
    });
    servidor
      .cuando(SUYAS, { actas: [respondida] })
      .cuando('GET /contratos/c1/entrega/actas/v1', respondida);
    let raiz = await abrir(deQuienArrienda('acta', { actaId: 'v1' }));
    const texto = textos(raiz);
    expect(texto).toContain('Julián aceptó, con 1 nota');
    expect(texto).toContain('«El mesón tiene una grieta»');
    expect(texto).toContain('Sala | Sin comentarios');
    expect(texto).toContain('2 juegos');
    expect(texto).toContain('Agua 01482, luz 20931');
    expect(texto).not.toContain('Está bien');
    await tocar(raiz, 'otra-version');
    raiz = await abrir(deQuienArrienda('entrega', { momento: 'ENTREGA' }));
    expect(textos(raiz)).toContain('«El mesón tiene una grieta»');
    expect(raiz.root.findAll((n) => n.props.etiqueta === 'Agua')[0].props.valor).toBe('01482');
  });
});

describe('quien vive ahí', () => {
  it('desde sus fotos ve que falta su respuesta', async () => {
    const raiz = await abrir({ pathname: '/mi-contrato/[id]/fotos', params: { id: 'c1' } });
    expect(textos(raiz)).toContain('Entrega del 15 de agosto | Falta tu respuesta');
    await tocar(raiz, 'acta-ENTREGA');
    expect(navegacion.push).toHaveBeenCalledWith(mia());
  });

  it('anota una foto, y salir y volver no borra lo escrito; acepta una vez con su nota', async () => {
    servidor.cuando(ACEPTAR, actaEa2({ estado: 'ACEPTADA_CON_NOTAS' }));
    let raiz = await abrir(mia());
    expect(textos(raiz)).toContain('La persiana de la sala no sube del todo.');
    await tocar(raiz, 'anotar-f2');
    await escribirEn(raiz, 'Tu nota', 'El mesón tiene una grieta');
    // Sin tocar «Listo»: se cierra la app y se vuelve a abrir.
    raiz = await abrir(mia());
    await espera();
    expect(textos(raiz)).toContain('«El mesón tiene una grieta»');
    expect(textos(raiz)).toContain('Con 1 nota');
    expect(nodo(raiz, 'boton-decision', 'onPress').props.deshabilitado).toBe(true);
    await entiendo(raiz);
    await act(async () => {
      const boton = nodo(raiz, 'boton-decision', 'onPress');
      boton.props.onPress();
      boton.props.onPress();
    });
    expect(cuerpos(ACEPTAR)).toEqual([
      { notas: [{ foto_id: 'f2', texto: 'El mesón tiene una grieta' }] },
    ]);
    await espera();
    expect(mockGuardado.size).toBe(0);
  });

  it('una foto suya se guarda con su clave y va con la nota', async () => {
    const FOTOS = 'POST /inquilino/contratos/c1/entrega/actas/v1/fotos';
    const conFoto = actaEa2({
      fotos_del_inquilino: [{ ...fotoDeActaEa2('m1', 'Cocina'), subida_por: 'INQUILINO' }],
    });
    servidor
      .cuando(FOTOS, () => {
        servidor.cuando('GET /inquilino/contratos/c1/entrega/actas/v1', conFoto);
        return conFoto;
      })
      .cuando(ACEPTAR, conFoto);
    const raiz = await abrir(mia());
    await tocar(raiz, 'anotar-f2');
    await escribirEn(raiz, 'Tu nota', 'Mira la grieta');
    await pulsar(raiz, 'Elegir de la galería');
    await espera();
    expect(servidor.hechas(FOTOS)).toMatchObject([
      { cuerpo: { zona: 'Cocina' }, archivo: { uri: 'file:///lista.jpg' } },
    ]);
    expect(servidor.hechas(FOTOS)[0].encabezados?.['Idempotency-Key']).toBeTruthy();
    await tocar(raiz, 'nota-lista');
    await entiendo(raiz);
    await tocar(raiz, 'boton-decision');
    expect(cuerpos(ACEPTAR)).toEqual([
      { notas: [{ foto_id: 'f2', texto: 'Mira la grieta', foto_propia_id: 'm1' }] },
    ]);
  });

  it('si enviaron otra versión, abre esa y conserva las notas de las fotos que siguen', async () => {
    const nueva = actaEa2({
      id: 'v2',
      version: 2,
      fotos: [fotoDeActaEa2('f2', 'Cocina'), fotoDeActaEa2('f3', 'Baño')],
    });
    let raiz = await abrir(mia());
    await tocar(raiz, 'anotar-f1');
    await escribirEn(raiz, 'Tu nota', 'La pared está rayada');
    await tocar(raiz, 'nota-lista');
    await tocar(raiz, 'anotar-f2');
    await escribirEn(raiz, 'Tu nota', 'El mesón tiene una grieta');
    await tocar(raiz, 'nota-lista');
    servidor
      .cuando(ACEPTAR, fallo('ENTREGA_CAMBIO'))
      .cuando(MIAS, { actas: [actaEa2({ es_la_ultima: false }), nueva] })
      .cuando('GET /inquilino/contratos/c1/entrega/actas/v2', nueva)
      .cuando('POST /inquilino/contratos/c1/entrega/actas/v2/aceptar', nueva);
    await entiendo(raiz);
    await tocar(raiz, 'boton-decision');
    await espera();
    expect(navegacion.replace).toHaveBeenCalledWith(mia({ actaId: 'v2', cambio: '1' }));
    raiz = await abrir(mia({ actaId: 'v2', cambio: '1' }));
    await espera();
    const texto = textos(raiz);
    expect(texto).toContain('Rodrigo envió una versión más nueva');
    expect(texto).toContain('«El mesón tiene una grieta»');
    expect(texto).toContain('Esta nota era de una foto que ya no está');
    await entiendo(raiz);
    await tocar(raiz, 'boton-decision');
    expect(cuerpos('POST /inquilino/contratos/c1/entrega/actas/v2/aceptar')).toEqual([
      { notas: [{ foto_id: 'f2', texto: 'El mesón tiene una grieta' }] },
    ]);
  });
});

it('el antes y el después van por zona; si falta un lado se dice y no se culpa a nadie', async () => {
  servidor.cuando('GET /contratos/c1/entrega/comparar', {
    entrega: actaEa2(),
    devolucion: actaEa2({ id: 'd1', momento: 'DEVOLUCION' }),
    zonas: [
      {
        zona: 'Cocina',
        entrega: [
          fotoDeActaEa2('f2', 'Cocina', {
            notas: [
              {
                texto: 'El mesón tiene una grieta',
                foto_propia_id: null,
                creada_en: '2026-08-16T15:00:00.000Z',
              },
            ],
          }),
        ],
        devolucion: [fotoDeActaEa2('d2', 'Cocina', { creado_en: '2026-10-01T15:00:00.000Z' })],
      },
      { zona: 'Terraza', entrega: [], devolucion: [fotoDeActaEa2('d3', 'Terraza')] },
    ],
  });
  const texto = textos(await abrir(deQuienArrienda('comparar')));
  expect(texto).toContain('15 de agosto de 2026');
  expect(texto).toContain('1 de octubre de 2026');
  expect(texto).toContain('Julián anotó al recibir: «El mesón tiene una grieta»');
  expect(texto).toMatch(/Terraza \| No hay foto \| Al entregar \| Al devolver/);
  expect(texto).toContain('RentCheck no dice quién causó un daño.');
});

describe('segunda vuelta (B10)', () => {
  const { ErrorTimeout } = jest.requireActual('../api/cliente');

  it('de la entrega a las fotos y de vuelta: no se abre otra ni se pierde lo escrito', async () => {
    let raiz = await abrir(deQuienArrienda('entrega', { momento: 'ENTREGA' }));
    await tocar(raiz, 'fotos-de-la-entrega');
    const destino = navegacion.push.mock.lastCall?.[0];
    raiz = await abrir(destino);
    await tocar(raiz, 'revisar-y-enviar');
    expect(navegacion.back).toHaveBeenCalledTimes(1);
    expect(navegacion.push).not.toHaveBeenCalled();
  });

  it('si el envío llegó pero no hubo respuesta, repetir muestra que quedó y no arma otra', async () => {
    servidor.cuando(GUARDAR, actaEa2({ estado: 'EN_ARMADO' })).cuando(ENVIAR, () => {
      servidor.cuando(SUYAS, { actas: [actaEa2()] });
      return new ErrorTimeout();
    });
    const raiz = await abrir(deQuienArrienda('entrega', { momento: 'ENTREGA' }));
    await pulsar(raiz, 'Enviar a Julián');
    await espera();
    await pulsar(raiz, 'Enviar a Julián');
    await espera();
    expect(textos(raiz)).toContain('La entrega quedó enviada');
    expect(servidor.hechas(GUARDAR)).toHaveLength(1);
  });

  it('una foto que no se supo si subió se repite sin volver a tomarla, con su clave', async () => {
    const FOTOS = 'POST /inquilino/contratos/c1/entrega/actas/v1/fotos';
    servidor.cuando(FOTOS, new ErrorTimeout());
    const raiz = await abrir(mia());
    await tocar(raiz, 'anotar-f2');
    await pulsar(raiz, 'Elegir de la galería');
    await espera();
    await pulsar(raiz, 'Probar otra vez');
    await espera();
    const claves = servidor.hechas(FOTOS).map((l) => l.encabezados?.['Idempotency-Key']);
    expect(claves).toHaveLength(2);
    expect(claves[1]).toBe(claves[0]);
  });

  it('una foto propia que quedó en la versión anterior se dice: no viaja sola', async () => {
    let raiz = await abrir(mia());
    const FOTOS = 'POST /inquilino/contratos/c1/entrega/actas/v1/fotos';
    const conFoto = actaEa2({
      fotos_del_inquilino: [{ ...fotoDeActaEa2('m1', 'Cocina'), subida_por: 'INQUILINO' }],
    });
    servidor.cuando(FOTOS, () => {
      servidor.cuando('GET /inquilino/contratos/c1/entrega/actas/v1', conFoto);
      return conFoto;
    });
    await tocar(raiz, 'anotar-f2');
    await pulsar(raiz, 'Elegir de la galería');
    await espera();
    await tocar(raiz, 'nota-lista');
    expect(textos(raiz)).toContain('Con una foto tuya');
    const nueva = actaEa2({ id: 'v2', version: 2 });
    servidor.cuando('GET /inquilino/contratos/c1/entrega/actas/v2', nueva);
    raiz = await abrir(mia({ actaId: 'v2', cambio: '1' }));
    await espera();
    expect(textos(raiz)).not.toContain('Con una foto tuya');
    expect(textos(raiz)).toContain('Vuelve a poner tu foto');
  });

  it('las notas de dos entregas no se pisan, y aceptar una no borra las otras', async () => {
    await guardarNotas('q1|c1|ENTREGA', { f1: { texto: 'Una', fotoPropiaId: null } });
    await guardarNotas('q1|c1|DEVOLUCION', { f9: { texto: 'Otra', fotoPropiaId: null } });
    expect(await leerNotas('q1|c1|ENTREGA')).toMatchObject({ f1: { texto: 'Una' } });
    await borrarNotas('q1|c1|DEVOLUCION');
    expect(await leerNotas('q1|c1|ENTREGA')).toMatchObject({ f1: { texto: 'Una' } });
    expect(await leerNotas('q1|c1|DEVOLUCION')).toEqual({});
    await borrarNotas();
    expect(await leerNotas('q1|c1|ENTREGA')).toEqual({});
    expect(mockGuardado.size).toBe(0);
  });
});
