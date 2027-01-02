// EA3 P1: publicar y Mi anuncio, estado por estado; y sin portal, las pantallas de siempre quedan como estaban (R32).
import { act, type ReactTestRenderer } from 'react-test-renderer';

import Inmuebles from '../../app/(arrendador)/(pestanas)/inmuebles';
import EditarInmueble from '../../app/(arrendador)/inmueble/[id]/editar';
import Unidad from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]';
import Foto from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/foto';
import Fotos from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/fotos';
import Lugar from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/lugar';
import Publicar from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/publicar';
import Previa from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/vista-previa';
import Compartir from '../../app/(arrendador)/mi-anuncio/[id]/compartir';
import MiAnuncio from '../../app/(arrendador)/mi-anuncio/[id]/index';
import Letrero from '../../app/(arrendador)/mi-anuncio/[id]/letrero';
import Publicado from '../../app/(arrendador)/mi-anuncio/[id]/publicado';
import Quitar from '../../app/(arrendador)/mi-anuncio/[id]/quitar';
import MisAnuncios from '../../app/(arrendador)/mis-anuncios';
import Perfil from '../../app/(arrendador)/perfil';
import type { AnuncioDeUnidad, AnuncioPropio } from '../api/anuncios';
import type { Ficha, FotoFicha } from '../api/ficha';
import type { AnuncioPublico } from '../api/portal';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { fallo } from '../pruebas/datosEa2';
import { inmuebleEjemplo, unidadEjemplo } from '../pruebas/datosInmuebles';
import { navegacion } from '../pruebas/navegacion';
import { respuestaDe } from '../pruebas/pantallas';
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
jest.mock('../componentes/v6/vibrar', () => ({ vibrarExito: jest.fn(), vibrarAdvertencia: jest.fn() }));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.setTimeout(30_000);

const U = '/inmueble/[id]/unidad/[unidadId]';
const { abrir, tocar, textos, cerrar, nodo } = caminos({
  [U]: ['arrendador', Unidad],
  [`${U}/lugar`]: ['arrendador', Lugar],
  [`${U}/fotos`]: ['arrendador', Fotos],
  [`${U}/foto`]: ['arrendador', Foto],
  [`${U}/publicar`]: ['arrendador', Publicar],
  [`${U}/vista-previa`]: ['arrendador', Previa],
  '/inmueble/[id]/editar': ['arrendador', EditarInmueble],
  '/inmuebles': ['arrendador', Inmuebles],
  '/perfil': ['arrendador', Perfil],
  '/mi-anuncio/[id]': ['arrendador', MiAnuncio],
  '/mi-anuncio/[id]/publicado': ['arrendador', Publicado],
  '/mi-anuncio/[id]/compartir': ['arrendador', Compartir],
  '/mi-anuncio/[id]/letrero': ['arrendador', Letrero],
  '/mi-anuncio/[id]/quitar': ['arrendador', Quitar],
  '/mis-anuncios': ['arrendador', MisAnuncios],
});

const enUnidad = (pantalla = '', extra: Record<string, string> = {}) => ({
  pathname: `${U}${pantalla && `/${pantalla}`}`,
  params: { id: 'i1', unidadId: 'u1', ...extra },
});
const enAnuncio = (pantalla = '') => ({ pathname: `/mi-anuncio/[id]${pantalla && `/${pantalla}`}`, params: { id: 'a1' } });
const ANUNCIO = 'GET /inmuebles/i1/unidades/u1/anuncio';
const PUBLICAR = 'POST /inmuebles/i1/unidades/u1/anuncio';
const PREVIA = `${ANUNCIO}/vista-previa`;
const FICHA = 'GET /inmuebles/i1/unidades/u1/ficha';

const anuncio = (extra: Partial<AnuncioPropio> = {}): AnuncioPropio => ({
  id: 'a1',
  codigo: 'K7M2QX9A',
  inmueble_id: 'i1',
  unidad_id: 'u1',
  unidad_nombre: 'Apto 302',
  situacion: 'VISIBLE',
  se_ve: true,
  no_se_ve_por: [],
  titulo: 'Apartamento de 2 habitaciones',
  titulo_escrito: null,
  descripcion: null,
  foto: null,
  fotos_que_no_salen: [],
  al_mes: { total_centavos: 180_000_000, renglones: [] },
  libre_desde: null,
  publicado_en: '2026-10-02T15:00:00.000Z',
  confirmado_en: '2026-10-02T15:00:00.000Z',
  vence_en: '2026-10-17T15:00:00.000Z',
  cerrado_en: null,
  motivo_cierre: null,
  revision: null,
  preguntaron: 0,
  esperan_respuesta: 0,
  ...extra,
});
const hay = (extra: Partial<AnuncioDeUnidad> = {}): AnuncioDeUnidad => ({
  anuncio: null,
  faltan: [],
  ocupada: false,
  libre_desde: null,
  aviso_matricula: null,
  fotos_que_no_salen: [],
  ...extra,
});
const previa: AnuncioPublico = {
  codigo: '',
  titulo: 'Apartamento de 2 habitaciones',
  descripcion: null,
  tipo: 'APARTAMENTO',
  ciudad: 'Bogotá',
  localidad: 'Suba',
  barrio: 'Niza',
  fotos: [{ url: 'https://f/1', miniatura_url: 'https://f/1m' }],
  metros_cuadrados: 54,
  numero_habitaciones: 2,
  numero_banos: 1,
  piso: 3,
  ascensor: null,
  acepta_mascotas: null,
  amoblado: false,
  parqueadero: 'NO_TIENE',
  administracion: 'INCLUIDA',
  servicios_incluidos: false,
  respaldo_pedido: 'CODEUDOR',
  libre_desde: null,
  al_mes: {
    total_centavos: 195_000_000,
    renglones: [
      { concepto: 'ARRIENDO', valor_centavos: 180_000_000, incluido: false, origen: 'DECLARADO' },
      { concepto: 'ADMINISTRACION', valor_centavos: 0, incluido: true, origen: 'DECLARADO' },
      { concepto: 'SERVICIOS', valor_centavos: 15_000_000, incluido: false, origen: 'ESTIMADO' },
    ],
  },
  sin_deposito: true,
  arrienda: 'Rosalba',
};
const foto = (extra: Partial<FotoFicha> = {}): FotoFicha => ({
  id: 'f1',
  espacio: 'Sala',
  visible: true,
  orden: 0,
  tomada_en: '2026-09-01T15:00:00.000Z',
  foto_url: 'https://f/1',
  miniatura_url: 'https://f/1m',
  con_alguien_viviendo: false,
  mostrar_habitada: false,
  ...extra,
});
const ficha = (fotos: FotoFicha[] = [foto()], faltan: Ficha['faltan'] = []) => ({
  unidad_id: 'u1',
  nombre: 'Apto 302',
  tipo: 'APARTAMENTO',
  uso_permitido: 'RESIDENCIAL',
  datos: { metros_cuadrados: 54, ascensor: null },
  fotos,
  faltan,
});

/** `undefined`: un servidor que no conoce el portal. */
const conPortal = (activo: boolean | undefined) =>
  servidor.cuando('GET /auth/capacidades', { ia: { activa: false }, ...(activo === undefined ? {} : { portal: { activo } }) });
const pedidas = () => servidor.llamadas.map((l) => `${l.metodo} ${l.ruta}`);
const deshabilitado = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID && n.props.accessibilityState)[0]?.props.accessibilityState.disabled;

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(ruta, respuesta);
  const inmueble = inmuebleEjemplo({ unidades: [unidadEjemplo()], barrio: 'Niza', localidad: 'Suba' });
  servidor
    .cuando('GET /inmuebles', [inmueble])
    .cuando('GET /inmuebles/i1', inmueble)
    .cuando('GET /contratos', [])
    .cuando('GET /pagos?estado=PENDIENTE', [])
    .cuando(FICHA, ficha())
    .cuando(ANUNCIO, hay())
    .cuando(PREVIA, previa)
    .cuando('GET /anuncios', [anuncio()])
    .cuando('GET /anuncios/a1/demanda', { sin_datos: true, personas: null, texto: '' })
    .cuando('GET /conversaciones?anuncio_id=a1', { items: [], siguiente_cursor: null });
  conPortal(true);
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

describe.each([
  ['un servidor que no lo conoce', undefined],
  ['el portal apagado', false],
])('con %s, nada se nota', (_, activo) => {
  beforeEach(() => void conPortal(activo));
  const sinNadaDelPortal = () => expect(pedidas().filter((p) => /anuncio|portal\/|conversaciones/.test(p))).toEqual([]);

  it('la unidad libre ofrece lo de siempre', async () => {
    const raiz = await abrir(enUnidad());
    const dice = textos(raiz);
    expect(dice).toContain('Hacer el contrato');
    expect(dice).toContain('Ya le arriendo a alguien');
    expect(dice).not.toMatch(/Publicar|anuncio|Ya tengo a quién/);
    expect(pedidas()).toContain(FICHA);
    sinNadaDelPortal();
  });

  it('las fotos, los datos del inmueble, el perfil y la lista quedan igual', async () => {
    expect(textos(await abrir(enUnidad('fotos')))).toMatch(/Las que ocultes no salen en la entrega \|.*Solo tú ves estas fotos \| Quien vive ahí solo ve las que pongas en su entrega\. \|/);
    expect(textos(await abrir(enUnidad('foto', { fotoId: 'f1' })))).not.toMatch(/anuncio/);
    const editar = await abrir({ pathname: '/inmueble/[id]/editar', params: { id: 'i1' } });
    expect([respuestaDe(editar, 'Ciudad'), respuestaDe(editar, 'Barrio'), respuestaDe(editar, 'Localidad')]).toEqual(['Bogotá', undefined, undefined]);
    expect(textos(await abrir({ pathname: '/perfil', params: { campo: 'matricula' } }))).not.toContain('atrícula');
    expect(textos(await abrir('/inmuebles'))).not.toContain('Mis anuncios');
    sinNadaDelPortal();
  });

  it('una pantalla del portal dice que no está disponible', async () => {
    expect(textos(await abrir(enAnuncio()))).toContain('Ahora no está disponible');
  });
});

describe('la unidad libre', () => {
  it('sin anuncio: publicar es lo primero y no se pierde nada de lo que había', async () => {
    const raiz = await abrir(enUnidad());
    await tocar(raiz, 'publicar-anuncio');
    expect(navegacion.push).toHaveBeenLastCalledWith(enUnidad('vista-previa'));
    await tocar(raiz, 'ya-tengo-a-quien');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/contrato/nuevo', params: { inmuebleId: 'i1', unidadId: 'u1' } });
    await tocar(raiz, 'ya-vive-alguien');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/contrato/existente', params: { unidadId: 'u1' } });
    // Lo que falta viene con el anuncio: la ficha no se pide aparte.
    expect(pedidas()).not.toContain(FICHA);
  });

  it('dice cuántas respuestas faltan con lo que trae el anuncio, y lleva a lo que falta', async () => {
    servidor.cuando(ANUNCIO, hay({ faltan: ['canon_base_centavos', 'piso', 'amoblado', 'fotos'] }));
    const raiz = await abrir(enUnidad());
    expect(textos(raiz)).toContain('Faltan 2 respuestas');
    await tocar(raiz, 'publicar-anuncio');
    expect(navegacion.push).toHaveBeenLastCalledWith(enUnidad('publicar'));
  });

  it('con anuncio dice cómo va y lleva a él', async () => {
    servidor.cuando(ANUNCIO, hay({ anuncio: anuncio({ preguntaron: 3, esperan_respuesta: 2 }) }));
    const raiz = await abrir(enUnidad());
    expect(textos(raiz)).toContain('Publicado. 2 personas esperan tu respuesta');
    await tocar(raiz, 'publicar-anuncio');
    expect(navegacion.push).toHaveBeenLastCalledWith(enAnuncio());
  });

  it('si no se pudo saber del anuncio, la unidad se ve y sus datos salen de la ficha', async () => {
    servidor.cuando(ANUNCIO, fallo('ERROR_INTERNO', undefined, 404)).cuando(FICHA, ficha([], ['piso', 'fotos']));
    const raiz = await abrir(enUnidad());
    expect(textos(raiz)).toContain('Falta 1 respuesta');
    expect(deshabilitado(raiz, 'publicar-anuncio')).toBe(false);
  });
});

describe('publicar', () => {
  it('dos toques seguidos mandan una sola vez, y la unidad queda detrás', async () => {
    servidor.cuando(PUBLICAR, anuncio());
    const raiz = await abrir(enUnidad('vista-previa'));
    const boton = nodo(raiz, 'publicar', 'onPress');
    await act(async () => {
      boton.props.onPress();
      boton.props.onPress();
    });
    const [envio, ...mas] = servidor.hechas(PUBLICAR);
    expect(mas).toEqual([]);
    expect(envio.cuerpo).toEqual({ titulo: null, descripcion: null });
    expect(envio.encabezados?.['Idempotency-Key']).toBeTruthy();
    expect(navegacion.dismissTo).toHaveBeenCalledWith(enUnidad());
    expect(navegacion.push).toHaveBeenLastCalledWith(enAnuncio('publicado'));
  });

  it('dice de dónde sale cada valor, y lo que nadie respondió no sale', async () => {
    const dice = textos(await abrir(enUnidad('vista-previa')));
    expect(dice).toContain('Pagarías al mes, con todo | $1.950.000');
    expect(dice).toContain('Arriendo | Lo dice Rosalba | $1.800.000');
    expect(dice).toContain('Administración | Lo dice Rosalba | Va en el arriendo');
    expect(dice).toContain('Servicios | Es un estimado, puede variar | $150.000');
    expect(dice).toContain('Aquí no te pueden pedir depósito');
    expect(dice).toContain('Piso 3');
    expect(dice).not.toMatch(/mascotas|ascensor/i);
  });

  it('con el nombre que no se puede mostrar y sin valores completos no dice «con todo»', async () => {
    servidor.cuando(PREVIA, {
      ...previa,
      arrienda: 'Quien arrienda',
      sin_deposito: undefined,
      al_mes: { ...previa.al_mes, renglones: previa.al_mes.renglones.slice(0, 1) },
    });
    const dice = textos(await abrir(enUnidad('vista-previa')));
    expect(dice).toContain('Lo dice quien arrienda');
    expect(dice).not.toMatch(/con todo|Lo arrienda|depósito/);
  });

  it('el espacio de una foto sale solo si el servidor lo manda', async () => {
    expect(textos(await abrir(enUnidad('vista-previa')))).not.toContain('Cocina');
    servidor.cuando(PREVIA, { ...previa, fotos: [{ ...previa.fotos[0], espacio: 'Cocina' }] });
    expect(textos(await abrir(enUnidad('vista-previa')))).toContain('Cocina');
  });

  it('lo que falta: sin lo que no aplica, y con lo guardado a medias no salta antes de saber', async () => {
    servidor.cuando(ANUNCIO, hay({ faltan: ['piso', 'matricula_arrendador'], aviso_matricula: 'Pasas de cinco.' }));
    const raiz = await abrir(enUnidad('publicar'));
    expect(textos(raiz)).toContain('Te faltan 2 datos');
    expect(textos(raiz)).toContain('Pasas de cinco.');
    await tocar(raiz, 'falta-matricula_arrendador');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/perfil', params: { campo: 'matricula' } });
    await tocar(raiz, 'todavia-no-la-tengo');
    expect(navegacion.back).toHaveBeenCalledTimes(1);
    await tocar(raiz, 'ver-como-queda');
    expect(navegacion.push).toHaveBeenLastCalledWith(enUnidad('vista-previa'));
    servidor.cuando(ANUNCIO, hay());
    expect(textos(await abrir(enUnidad('publicar')))).toBe(`redirige:${JSON.stringify(enUnidad('vista-previa'))}`);
  });

  it('ocupada sin fecha de salida: lo dice y no deja publicar', async () => {
    servidor.cuando(ANUNCIO, hay({ ocupada: true }));
    expect(textos(await abrir(enUnidad('publicar')))).toContain('Podrás hacerlo cuando el arriendo tenga fecha de salida.');
    const raiz = await abrir(enUnidad('vista-previa'));
    expect(deshabilitado(raiz, 'publicar')).toBe(true);
  });
});

describe('Mi anuncio', () => {
  const abrirCon = (extra: Partial<AnuncioPropio>, otros: AnuncioPropio[] = []) => {
    servidor.cuando('GET /anuncios', [...otros, anuncio(extra)]);
    return abrir(enAnuncio());
  };
  const puertas = (raiz: ReactTestRenderer) => [
    ...new Set(raiz.root.findAll((n) => /^puerta-/.test(String(n.props.testID))).map((n) => n.props.testID.slice(7))),
  ];

  it('visible: las cuatro puertas, y cuántos buscan algo así solo si hay un número', async () => {
    const raiz = await abrirCon({});
    expect(puertas(raiz)).toEqual(['sigue-libre', 'compartir', 'como-lo-ven', 'fotos-y-datos']);
    expect(textos(raiz)).toContain('Antes del 17 de octubre');
    expect(textos(raiz)).not.toMatch(/algo así/);
    servidor.cuando('GET /anuncios/a1/demanda', { sin_datos: false, personas: 4, texto: '' });
    expect(textos(await abrirCon({}))).toContain('4 personas buscan algo así');
  });

  it('visible pero algo del lugar cambió: dice qué y lleva a completarlo', async () => {
    const raiz = await abrirCon({ se_ve: false, no_se_ve_por: ['FICHA_INCOMPLETA', 'SIN_FOTOS_PARA_MOSTRAR'], preguntaron: 1 });
    expect(textos(raiz)).toContain('Falta un dato del lugar. No tiene fotos para mostrar');
    expect(puertas(raiz)).toEqual(['como-lo-ven', 'fotos-y-datos']);
    expect(nodo(raiz, 'ver-preguntas', 'onPress')).toBeDefined();
    await tocar(raiz, 'completarlo');
    expect(navegacion.push).toHaveBeenLastCalledWith(enUnidad('publicar'));
    // Con alguien viviendo ahí no hay nada que completar.
    expect(nodo(await abrirCon({ se_ve: false, no_se_ve_por: ['UNIDAD_OCUPADA'] }), 'completarlo', 'onPress')).toBeUndefined();
  });

  it('al activarlo falta algo: se va a lo que falta', async () => {
    servidor.cuando('POST /anuncios/a1/activar', fallo('ANUNCIO_INCOMPLETO', { faltan: ['piso'] }));
    const raiz = await abrirCon({ situacion: 'PAUSADO', se_ve: false, vence_en: null });
    await tocar(raiz, 'activar');
    expect(navegacion.push).toHaveBeenLastCalledWith(enUnidad('publicar'));
  });

  it('en revisión sin poder explicar: ya no se ofrece y se ve lo que contó', async () => {
    const raiz = await abrirCon({
      situacion: 'EN_REVISION',
      se_ve: false,
      revision: { desde: '2026-10-01T00:00:00.000Z', explicacion: 'Es mío.', puede_explicar: false },
    });
    expect(textos(raiz)).toContain('Esto nos contaste | Es mío.');
    expect(nodo(raiz, 'contar-version', 'onPress')).toBeUndefined();
  });

  it('cerrado: publicar otra vez, o ver el que ya hay de ese lugar', async () => {
    const cerrado = { situacion: 'CERRADO', se_ve: false, motivo_cierre: 'REPORTES', cerrado_en: '2026-10-01T15:00:00.000Z' } as const;
    const raiz = await abrirCon(cerrado);
    expect(textos(raiz)).toContain('Lo cerramos después de revisarlo | Se cerró el 1 de octubre de 2026');
    expect(puertas(raiz)).toEqual([]);
    await tocar(raiz, 'publicar-otra-vez');
    expect(navegacion.push).toHaveBeenLastCalledWith(enUnidad('publicar'));
    expect(textos(await abrirCon(cerrado, [anuncio({ id: 'a2' })]))).toContain('Ver el de ahora');
  });

  it('una situación que esta versión no conoce no se cae', async () => {
    expect(textos(await abrirCon({ situacion: 'NUEVA' as never, se_ve: false }))).toContain('Mira cómo va');
  });

  it('uno que no está en la lista lo dice y lleva a los demás', async () => {
    servidor.cuando('GET /anuncios', []);
    expect(textos(await abrir(enAnuncio()))).toContain('No encontramos ese anuncio');
  });

  it('si preguntaron más de los que se alcanzan a nombrar, no se dice quiénes', async () => {
    const de = (id: string, nombre: string) => ({ id, quien_busca: { nombre } });
    servidor.cuando('GET /conversaciones?anuncio_id=a1', { items: [de('1', 'Marta'), de('2', 'Cuenta cerrada')], siguiente_cursor: null });
    const raiz = await abrirCon({ preguntaron: 2 });
    expect(textos(raiz)).toContain('2 personas preguntaron');
    expect(textos(raiz)).not.toMatch(/Marta|Cuenta/);
    expect(textos(raiz)).toContain('Ver lo que escribieron');
  });

  it('«Ya está publicado» solo si es cierto, y dice si una foto se quedó por fuera', async () => {
    servidor.cuando('GET /anuncios', [anuncio({ fotos_que_no_salen: [{ id: 'f1', espacio: 'Sala', razon: 'CON_UBICACION' }] })]);
    expect(textos(await abrir(enAnuncio('publicado')))).toContain('Una foto no salió porque dice dónde se tomó');
    servidor.cuando('GET /anuncios', [anuncio({ situacion: 'PAUSADO', se_ve: false })]);
    expect(textos(await abrir(enAnuncio('publicado')))).toContain('redirige:');
  });

  it('no se comparte lo que nadie ve; el letrero en pausa sí se imprime, y sin precio si falta un dato', async () => {
    servidor.cuando('GET /anuncios', [anuncio({ situacion: 'PAUSADO', se_ve: false, no_se_ve_por: ['FICHA_INCOMPLETA'] })]);
    expect(textos(await abrir(enAnuncio('compartir')))).toContain('Ahora nadie lo ve');
    const raiz = await abrir(enAnuncio('letrero'));
    expect(textos(raiz)).toContain('Sale sin el precio');
    expect(textos(raiz)).not.toContain('$1.950.000');
    servidor.cuando('GET /anuncios/a1/letrero.pdf?precio=no', null);
    await tocar(raiz, 'descargar-letrero');
    expect(servidor.hechas('GET /anuncios/a1/letrero.pdf?precio=no')).toHaveLength(1);
  });

  it('quitar: el botón espera la casilla y manda una sola vez', async () => {
    servidor.cuando('POST /anuncios/a1/quitar', anuncio({ situacion: 'CERRADO', se_ve: false, motivo_cierre: 'LO_QUITO' }));
    const raiz = await abrir(enAnuncio('quitar'));
    expect(deshabilitado(raiz, 'boton-decision')).toBe(true);
    await act(async () =>
      raiz.root.findAll((n) => n.props.testID === 'casilla-entiendo' && n.props.onCambiar)[0].props.onCambiar(true),
    );
    const boton = nodo(raiz, 'boton-decision', 'onPress');
    await act(async () => {
      boton.props.onPress();
      boton.props.onPress();
    });
    expect(servidor.hechas('POST /anuncios/a1/quitar')).toHaveLength(1);
    expect(navegacion.dismissTo).toHaveBeenCalledWith(enAnuncio());
  });
});

describe('las fotos de la ficha', () => {
  it('sin publicar, la ubicación no es un problema; publicado, sí', async () => {
    const fotos_que_no_salen = [{ id: 'f1', espacio: 'Sala', razon: 'CON_UBICACION' as const }];
    servidor.cuando(ANUNCIO, hay({ fotos_que_no_salen }));
    expect(textos(await abrir(enUnidad('fotos')))).toContain('Sala | Se ve');
    servidor.cuando(ANUNCIO, hay({ fotos_que_no_salen, anuncio: anuncio() }));
    expect(textos(await abrir(enUnidad('fotos')))).toContain('Súbela otra vez');
  });

  it('si no se sabe si está publicado, no dice que solo tú las ves', async () => {
    servidor.cuando(ANUNCIO, fallo('ERROR_INTERNO', undefined, 500));
    expect(textos(await abrir(enUnidad('fotos')))).not.toMatch(/Solo tú ves|En el anuncio salen/);
  });

  it('una tomada con alguien viviendo ahí se muestra después de verla, y se puede devolver', async () => {
    const PATCH = 'PATCH /inmuebles/i1/unidades/u1/fotos/f1';
    servidor.cuando(FICHA, ficha([foto({ con_alguien_viviendo: true })])).cuando(PATCH, foto());
    let raiz = await abrir(enUnidad('foto', { fotoId: 'f1' }));
    expect(nodo(raiz, 'si-mostrarla', 'onPress')).toBeUndefined();
    await tocar(raiz, 'mirar-para-mostrar');
    await tocar(raiz, 'si-mostrarla');
    expect(servidor.hechas(PATCH)[0].cuerpo).toEqual({ mostrar_habitada: true });
    servidor.cuando(FICHA, ficha([foto({ con_alguien_viviendo: true, mostrar_habitada: true })]));
    raiz = await abrir(enUnidad('foto', { fotoId: 'f1' }));
    await tocar(raiz, 'no-mostrar');
    expect(servidor.hechas(PATCH)[1].cuerpo).toEqual({ mostrar_habitada: false });
  });
});

it('Mis anuncios: los cerrados aparte, y «Unidad principal» se distingue por su dirección si ya se sabe', async () => {
  servidor.cuando('GET /anuncios', [
    anuncio({ id: 'a2', situacion: 'PAUSADO', se_ve: false }),
    anuncio({ situacion: 'CERRADO', se_ve: false, motivo_cierre: 'SE_ARRENDO' }),
  ]);
  const raiz = await abrir('/mis-anuncios');
  expect(textos(raiz)).toBe('Volver | Mis anuncios | Apto 302 | En pausa | Cerrados | Apto 302 | Ya se arrendó');
  servidor.cuando('GET /anuncios', []);
  expect(textos(await abrir('/mis-anuncios'))).toContain('No tienes anuncios');
});
