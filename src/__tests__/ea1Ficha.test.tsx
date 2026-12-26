// EA1 A6: la ficha del lugar (datos y fotos) y la entrega que parte de ella.
import { act, type ReactTestRenderer } from 'react-test-renderer';
import { Alert } from 'react-native';

import Inventario from '../../app/(arrendador)/contrato/[id]/inventario';
import DatosDeLaUnidad from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/editar';
import LoQuePreguntan from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/ficha';
import FotoDelLugar from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/foto';
import FotosDelLugar from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/fotos';
import { ErrorApi, ErrorTimeout } from '../api/cliente';
import { MENSAJE_AUN_NO_DISPONIBLE, MENSAJES_ERROR } from '../api/errores';
import type { Ficha, FotoFicha } from '../api/ficha';
import { cambiosDeFicha, moverFoto, valoresDeFicha } from '../ficha/reglas';
import { crearToken } from '../pruebas/crearToken';
import { inmuebleEjemplo } from '../pruebas/datosInmuebles';
import { navegacion } from '../pruebas/navegacion';
import {
  cambiar,
  campoDe,
  escribirEn,
  pulsar,
  renderizarPantalla,
  respuestaDe,
  textosDe,
} from '../pruebas/pantallas';
import { servidor } from '../pruebas/servidor';
import type { DatosSesion } from '../sesion/tipos';

const mockElegir = jest.fn();
const mockVarias = jest.fn();
jest.mock('../utilidades/foto', () => ({
  ...jest.requireActual('../utilidades/foto'),
  elegirFoto: (...a: unknown[]) => mockElegir(...a),
  elegirVariasFotos: (...a: unknown[]) => mockVarias(...a),
}));
jest.mock('../utilidades/comprobante', () => ({
  ...jest.requireActual('../utilidades/comprobante'),
  prepararFoto: async (a: object) => a,
}));
jest.mock('expo-router', () => jest.requireActual('../pruebas/navegacion').routerFalso);
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: jest.requireActual('../pruebas/servidor').servidor.api,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v6/vibrar', () => ({ vibrarExito: jest.fn(), vibrarAdvertencia: jest.fn() }));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));

const sesion: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};

const fallo = (status: number, codigo: string | null, mensaje: string, detalles?: unknown) =>
  new ErrorApi({ status, codigo, mensaje, detalles });


const BASE = '/inmuebles/i1/unidades/u1';
const foto = (id: string, espacio: string, extra: Partial<FotoFicha> = {}): FotoFicha => ({
  id,
  espacio,
  orden: 1,
  visible: true,
  tomada_en: '2026-09-15T15:00:00.000Z',
  foto_url: null,
  ...extra,
});
const ficha = (extra: Partial<Ficha> = {}): Ficha => ({
  unidad_id: 'u1',
  nombre: 'Apto 302',
  tipo: 'APARTAMENTO',
  uso_permitido: 'RESIDENCIAL',
  datos: {
    metros_cuadrados: 62.5,
    numero_habitaciones: 3,
    numero_banos: 2,
    ocupantes_maximos: 4,
    acepta_mascotas: false,
    piso: null,
    amoblado: null,
    parqueadero: null,
    administracion: null,
    administracion_centavos: null,
    servicios_incluidos: true,
    servicios_estimado_centavos: null,
    respaldo_pedido: null,
    disponible_desde: null,
  },
  fotos: [foto('f1', 'Sala'), foto('f2', 'Cocina'), foto('f3', 'Baño', { visible: false })],
  faltan: ['piso', 'amoblado', 'parqueadero', 'administracion', 'respaldo_pedido', 'disponible_desde'],
  ...extra,
});
const archivo = (n: number) => ({ uri: `file:///f${n}.jpg`, name: 'x.jpg', type: 'image/jpeg' });

beforeEach(() => {
  jest.clearAllMocks();
  servidor.reiniciar();
  navegacion.reiniciar({ id: 'i1', unidadId: 'u1' });
  servidor
    .cuando(`GET ${BASE}/ficha`, ficha())
    .cuando('GET /inmuebles/i1', inmuebleEjemplo())
    .cuando('GET /contratos', []);
});

const montar = (pantalla: React.ReactElement) => renderizarPantalla(pantalla, sesion);
const espera = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))));
const existe = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID).length > 0;
const con = (raiz: ReactTestRenderer, testID: string, prop: string) =>
  raiz.root.find((n) => n.props.testID === testID && typeof n.props[prop] === 'function');
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  await act(async () => con(raiz, testID, 'onPress').props.onPress());
  await espera();
};
const escoger = async (raiz: ReactTestRenderer, testID: string, valor: unknown) => {
  await act(async () => con(raiz, testID, 'onCambiar').props.onCambiar(valor));
};
const zona = async (raiz: ReactTestRenderer, nombre: string) => {
  await act(async () =>
    raiz.root
      .find((n) => n.props.accessibilityLabel === nombre && typeof n.props.onPress === 'function')
      .props.onPress(),
  );
};

describe('en la unidad', () => {
  it('en Datos, lo que preguntan antes de arrendar dice cuántas respuestas faltan y lleva allá', async () => {
    const { raiz } = await montar(<DatosDeLaUnidad />);
    await espera();
    expect(textosDe(raiz)).toContain('Faltan 6 respuestas');
    await tocar(raiz, 'lo-que-preguntan');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]/ficha',
      params: { id: 'i1', unidadId: 'u1' },
    });
  });

  it('con un servidor viejo no aparece', async () => {
    servidor.cuando(`GET ${BASE}/ficha`, fallo(404, null, `Cannot GET ${BASE}/ficha`));
    const { raiz } = await montar(<DatosDeLaUnidad />);
    await espera();
    expect(existe(raiz, 'lo-que-preguntan')).toBe(false);
    expect(respuestaDe(raiz, 'Nombre')).toBe('Apto 302');
  });
});

describe('lo que preguntan antes de arrendar', () => {
  it('lo que falta queda abierto, lo demás puesto, y se manda solo lo que cambió', async () => {
    servidor.cuando(`PATCH ${BASE}/ficha`, ficha());
    const { raiz } = await montar(<LoQuePreguntan />);
    await espera();
    for (const p of ['Piso', '¿Va amoblado?', 'Parqueadero', 'Administración', '¿Qué respaldo pides?', 'Está libre desde']) {
      expect(respuestaDe(raiz, p)).toBeUndefined();
      expect(textosDe(raiz)).toContain(p);
    }
    expect(respuestaDe(raiz, '¿Acepta mascotas?')).toBe('No');
    expect(respuestaDe(raiz, 'Agua, luz, gas e internet')).toBe('Incluidos');
    // En una vivienda, el área y lo demás se responden en Datos.
    expect(textosDe(raiz)).not.toContain('Área');
    expect(textosDe(raiz)).not.toContain('¿Cuánto es al mes?');
    await escribirEn(raiz, 'Piso', '-1');
    await escoger(raiz, 'administracion', 'APARTE');
    expect(textosDe(raiz)).toContain('¿Cuánto es al mes?');
    await escoger(raiz, 'amoblado', 'no');
    expect(respuestaDe(raiz, '¿Va amoblado?')).toBe('No');
    await pulsar(raiz, 'Guardar');
    await espera();
    expect(servidor.hechas(`PATCH ${BASE}/ficha`)[0].cuerpo).toEqual({
      piso: -1,
      administracion: 'APARTE',
      amoblado: false,
    });
    expect(navegacion.back).toHaveBeenCalledTimes(1);
  });

  it('lo que no aplica a un parqueadero no se pregunta', async () => {
    const vacios = Object.fromEntries(Object.keys(ficha().datos).map((k) => [k, null]));
    servidor.cuando(
      `GET ${BASE}/ficha`,
      ficha({
        tipo: 'PARQUEADERO',
        uso_permitido: 'COMERCIAL',
        datos: vacios as Ficha['datos'],
        faltan: ['metros_cuadrados', 'piso', 'administracion', 'respaldo_pedido', 'disponible_desde', 'fotos'],
      }),
    );
    const { raiz } = await montar(<LoQuePreguntan />);
    await espera();
    expect(campoDe(raiz, 'Habitaciones')).toBeUndefined();
    expect(textosDe(raiz)).not.toContain('¿Acepta mascotas?');
    expect(campoDe(raiz, 'Piso')).toBeDefined();
  });

  it('si falla conserva lo escrito; un número imposible no se manda', async () => {
    servidor
      .cuando(`GET ${BASE}/ficha`, ficha({ tipo: 'LOCAL', uso_permitido: 'COMERCIAL' }))
      .cuando(`PATCH ${BASE}/ficha`, new ErrorTimeout());
    const { raiz } = await montar(<LoQuePreguntan />);
    await espera();
    await cambiar(raiz, 'Baños');
    await escribirEn(raiz, 'Baños', '2,5');
    await pulsar(raiz, 'Guardar');
    expect(textosDe(raiz)).toContain('Revisa este número.');
    expect(servidor.hechas(`PATCH ${BASE}/ficha`)).toHaveLength(0);
    await escribirEn(raiz, 'Baños', '1');
    await pulsar(raiz, 'Guardar');
    await espera();
    expect(servidor.hechas(`PATCH ${BASE}/ficha`)).toHaveLength(1);
    expect(campoDe(raiz, 'Baños')?.props.value).toBe('1');
    expect(navegacion.back).not.toHaveBeenCalled();
  });

  it('servidor viejo: lo dice', async () => {
    servidor.cuando(`GET ${BASE}/ficha`, fallo(404, null, `Cannot GET ${BASE}/ficha`));
    const { raiz } = await montar(<LoQuePreguntan />);
    await espera();
    expect(textosDe(raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
  });

  it('sin administración no se manda su valor', () => {
    const datos = { ...ficha().datos, administracion: 'APARTE' as const, administracion_centavos: 5 };
    expect(cambiosDeFicha(datos, { ...valoresDeFicha(datos), administracion: 'NO_HAY' })).toEqual({
      administracion: 'NO_HAY',
    });
  });
});

describe('las fotos del lugar', () => {
  it('se escoge el lugar y suben varias, una por una; la que falla se puede reintentar', async () => {
    let subidas = 0;
    servidor.cuando(`POST ${BASE}/fotos`, () => {
      subidas += 1;
      return subidas === 2 ? fallo(409, 'LIMITE_DE_FOTOS', 'x') : foto(`n${subidas}`, 'Sala');
    });
    mockVarias.mockResolvedValue({ archivos: [archivo(1), archivo(2)], fallas: [] });
    const { raiz } = await montar(<FotosDelLugar />);
    await espera();
    await tocar(raiz, 'agregar-fotos');
    await pulsar(raiz, 'Elegir de la galería');
    await espera();
    expect(mockVarias).not.toHaveBeenCalled();
    expect(textosDe(raiz)).toContain('Elige la zona de la foto.');
    await zona(raiz, 'Sala');
    await pulsar(raiz, 'Elegir de la galería');
    await espera();
    await espera();
    expect(mockVarias).toHaveBeenCalledWith(17);
    expect(servidor.hechas(`POST ${BASE}/fotos`)).toHaveLength(2);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['No se subió', MENSAJES_ERROR.LIMITE_DE_FOTOS]),
    );
    await pulsar(raiz, 'Reintentar');
    await espera();
    expect(servidor.hechas(`POST ${BASE}/fotos`)).toHaveLength(3);
    expect(existe(raiz, 'cola-fotos')).toBe(false);
  });

  it('una oculta se nota, y cada una abre su pantalla', async () => {
    const { raiz } = await montar(<FotosDelLugar />);
    await espera();
    expect(textosDe(raiz).filter((t) => t === 'Oculta')).toHaveLength(1);
    await tocar(raiz, 'foto-f2');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]/foto',
      params: { id: 'i1', unidadId: 'u1', fotoId: 'f2' },
    });
  });

  it('cambiar el nombre, ocultarla, moverla y quitarla', async () => {
    navegacion.reiniciar({ id: 'i1', unidadId: 'u1', fotoId: 'f2' });
    servidor
      .cuando(`PATCH ${BASE}/fotos/f2`, foto('f2', 'Cocina integral'))
      .cuando(`PATCH ${BASE}/fotos/orden`, ficha())
      .cuando(`DELETE ${BASE}/fotos/f2`, ficha());
    const { raiz } = await montar(<FotoDelLugar />);
    await espera();
    await pulsar(raiz, 'Ponerla antes');
    await espera();
    expect(servidor.hechas(`PATCH ${BASE}/fotos/orden`)[0].cuerpo).toEqual({
      ids: ['f2', 'f1', 'f3'],
    });
    await escribirEn(raiz, '¿Qué espacio es?', ' Cocina integral ');
    await pulsar(raiz, 'Guardar');
    await espera();
    expect(servidor.hechas(`PATCH ${BASE}/fotos/f2`)[0].cuerpo).toEqual({
      espacio: 'Cocina integral',
    });
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await pulsar(raiz, 'Quitar la foto');
    expect(servidor.hechas(`DELETE ${BASE}/fotos/f2`)).toHaveLength(0);
    await act(async () => alerta.mock.calls[0][2]?.[1].onPress?.());
    await espera();
    expect(servidor.hechas(`DELETE ${BASE}/fotos/f2`)).toHaveLength(1);
    alerta.mockRestore();
  });

  it('repetirla sube la nueva antes de quitar la de antes, y queda en su puesto', async () => {
    navegacion.reiniciar({ id: 'i1', unidadId: 'u1', fotoId: 'f2' });
    servidor
      .cuando(`POST ${BASE}/fotos`, foto('n1', 'Cocina'))
      .cuando(`DELETE ${BASE}/fotos/f2`, ficha())
      .cuando(`PATCH ${BASE}/fotos/orden`, ficha());
    mockElegir.mockResolvedValue({ tipo: 'elegida', archivo: archivo(1) });
    const { raiz } = await montar(<FotoDelLugar />);
    await espera();
    await pulsar(raiz, 'Repetir la foto');
    await espera();
    const hechas = servidor.llamadas.filter((l) => l.metodo !== 'GET').map((l) => l.metodo);
    expect(hechas).toEqual(['POST', 'DELETE', 'PATCH']);
    expect(servidor.hechas(`PATCH ${BASE}/fotos/orden`)[0].cuerpo).toEqual({
      ids: ['f1', 'n1', 'f3'],
    });
  });

  it('mover en la punta no hace nada', () => {
    expect(moverFoto(['a', 'b'], 'a', -1)).toBeNull();
    expect(moverFoto(['a', 'b'], 'b', 1)).toBeNull();
  });
});

describe('la entrega desde la ficha', () => {
  const entregada = (id: string, de: string | null) => ({
    id,
    contrato_id: 'c1',
    unidad_id: 'u1',
    momento: 'ENTREGA',
    zona: 'Sala',
    creado_en: '2026-10-01T15:00:00.000Z',
    foto_url: null,
    foto_unidad_id: de,
  });
  let entregadas: object[] = [];
  beforeEach(() => {
    entregadas = [];
    navegacion.reiniciar({ id: 'c1' });
    servidor
      .cuando('GET /contratos/c1', {
        id: 'c1',
        estado: 'ACTIVO',
        inquilino: { id: 'q1', nombre: 'Camilo Pardo' },
        unidad: { id: 'u1', inmueble_id: 'i1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
      })
      .cuando('GET /contratos/c1/fotos-inventario?momento=ENTREGA', () => entregadas)
      .cuando('GET /contratos/c1/fotos-inventario?momento=DEVOLUCION', []);
  });
  const CREAR = 'POST /contratos/c1/fotos-inventario/desde-ficha';

  it('las visibles siguen igual, la oculta no va sola, y repetir una la saca y la pone en la cola', async () => {
    servidor.cuando(CREAR, () => {
      entregadas = [entregada('e1', 'f1')];
      return entregadas;
    });
    mockElegir.mockResolvedValue({ tipo: 'elegida', archivo: archivo(9) });
    const { raiz } = await montar(<Inventario />);
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Ya tienes 3 fotos de este lugar', 'Confirmar 2 fotos']),
    );
    await act(async () =>
      raiz.root
        .find(
          (n) =>
            n.props.accessibilityLabel === 'Repetir la foto de Cocina' &&
            typeof n.props.onPress === 'function' &&
            n.props.titulo === 'Repetir',
        )
        .props.onPress(),
    );
    await espera();
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Confirmar 1 foto', 'Por subir', 'Pendiente']));
    await tocar(raiz, 'entregar-desde-ficha');
    expect(servidor.hechas(CREAR)[0].cuerpo).toEqual({ ids: ['f1'] });
    // Lo que quedó por subir a mano sigue ahí.
    expect(textosDe(raiz)).toContain('Por subir');
    // La entregada ya no se ofrece.
    await pulsar(raiz, 'Usar fotos de la ficha del lugar');
    expect(existe(raiz, 'sigue-f1')).toBe(false);
    expect(existe(raiz, 'sigue-f2')).toBe(true);
  });

  it('si no se pudieron copiar lo dice y se puede repetir', async () => {
    servidor.cuando(CREAR, fallo(503, 'FOTOS_SIN_COPIAR', 'x'));
    const { raiz } = await montar(<Inventario />);
    await espera();
    await tocar(raiz, 'entregar-desde-ficha');
    expect(textosDe(raiz)).toContain(MENSAJES_ERROR.FOTOS_SIN_COPIAR);
    expect(textosDe(raiz)).toContain('Confirmar 2 fotos');
  });

  it('al devolver, con un arriendo terminado o con un servidor viejo, no aparece', async () => {
    const { raiz } = await montar(<Inventario />);
    await espera();
    await zona(raiz, 'Al devolver');
    await espera();
    expect(existe(raiz, 'desde-la-ficha')).toBe(false);
    await act(async () => raiz.unmount());
    servidor.cuando('GET /contratos/c1', {
      id: 'c1',
      estado: 'TERMINADO_ANTICIPADAMENTE',
      inquilino: { id: 'q1', nombre: 'Camilo Pardo' },
      unidad: { id: 'u1', inmueble_id: 'i1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
    });
    const terminado = await montar(<Inventario />);
    await espera();
    expect(existe(terminado.raiz, 'desde-la-ficha')).toBe(false);
    await act(async () => terminado.raiz.unmount());

    servidor
      .cuando('GET /contratos/c1', {
        id: 'c1',
        estado: 'ACTIVO',
        inquilino: { id: 'q1', nombre: 'Camilo Pardo' },
        unidad: { id: 'u1', inmueble_id: 'i1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
      })
      .cuando(`GET ${BASE}/ficha`, fallo(404, null, `Cannot GET ${BASE}/ficha`));
    const viejo = await montar(<Inventario />);
    await espera();
    expect(existe(viejo.raiz, 'desde-la-ficha')).toBe(false);
    expect(textosDe(viejo.raiz)).toContain('Toca un lugar y agrega la foto');
  });
});
