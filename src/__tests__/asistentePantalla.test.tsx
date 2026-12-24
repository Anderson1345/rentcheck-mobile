// Pantalla del asistente (ASIS-A1): envío, carga, errores 503 y 429, chips, nueva conversación, historial
// recortado a 10, rol enviado solo con ambos roles, botones que navegan o abren un documento, y que el
// texto del asistente se muestra tal cual sin abrir ningún enlace.
import * as Linking from 'expo-linking';
import { act } from 'react-test-renderer';

import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import { PantallaAsistente } from '../componentes/v6/asistente/PantallaAsistente';
import { crearToken } from '../pruebas/crearToken';
import {
  botonDe,
  escribirEn,
  hayBoton,
  renderizarPantalla,
  textosDe,
} from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';
import { ErrorDescarga } from '../utilidades/documentos';

jest.setTimeout(60_000);

const mockEnviar = jest.fn();
const mockPush = jest.fn();
const mockListarDocumentos = jest.fn();
const mockListarDocumentosInquilino = jest.fn();
const mockDescargar = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View accessibilityLabel="Cargando" /> };
});
jest.mock('expo-linking', () => ({ openURL: jest.fn().mockResolvedValue(true) }));
jest.mock('../api/asistente', () => ({
  ...jest.requireActual('../api/asistente'),
  enviarMensajeAsistente: (...a: unknown[]) => mockEnviar(...a),
}));
jest.mock('../api/contratos', () => ({
  ...jest.requireActual('../api/contratos'),
  listarDocumentos: (...a: unknown[]) => mockListarDocumentos(...a),
}));
jest.mock('../api/inquilino', () => ({
  ...jest.requireActual('../api/inquilino'),
  listarDocumentosInquilino: (...a: unknown[]) => mockListarDocumentosInquilino(...a),
}));
jest.mock('../utilidades/documentos', () => ({
  ...jest.requireActual('../utilidades/documentos'),
  descargarYCompartir: (...a: unknown[]) => mockDescargar(...a),
}));

const sesionArrendador: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};
const sesionInquilino: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};

const CAMPO = 'Escribe tu pregunta';
const FIJO =
  'Prepara borradores que tú confirmas. No envía ni aprueba nada solo. En temas legales orienta; no reemplaza a un abogado.';

const respuesta = (texto: string, acciones: unknown[] = []) => ({
  respuesta: texto,
  acciones,
  herramientas_usadas: ['resumen_panel'],
});

const montarArrendador = (rolesDeLaSesion?: readonly ('arrendador' | 'inquilino')[]) =>
  renderizarPantalla(
    <PantallaAsistente rol="arrendador" rolesDeLaSesion={rolesDeLaSesion} />,
    sesionArrendador,
  );
const montarInquilino = () =>
  renderizarPantalla(<PantallaAsistente rol="inquilino" />, sesionInquilino);

type Raiz = Awaited<ReturnType<typeof montarArrendador>>['raiz'];

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });
const todo = (raiz: Raiz) => textosDe(raiz);
const enviar = async (raiz: Raiz, texto: string) => {
  await escribirEn(raiz, CAMPO, texto);
  await act(async () => {
    botonDe(raiz, 'Enviar pregunta').props.onPress();
  });
  await esperar();
};
const deshabilitado = (raiz: Raiz, titulo: string) =>
  botonDe(raiz, titulo).props.accessibilityState.disabled === true;
const burbujas = (raiz: Raiz, cual: 'persona' | 'asistente') =>
  raiz.root.findAll((n) => n.props.testID === `burbuja-${cual}` && typeof n.type === 'string');
const campoTexto = (raiz: Raiz) =>
  raiz.root.findAll(
    (n) => n.props.accessibilityLabel === CAMPO && typeof n.props.onChangeText === 'function',
  )[0];

beforeEach(() => {
  jest.restoreAllMocks();
  for (const m of [mockEnviar, mockPush, mockListarDocumentos, mockListarDocumentosInquilino, mockDescargar])
    m.mockReset();
  (Linking.openURL as jest.Mock).mockClear();
  mockEnviar.mockResolvedValue(respuesta('Hola, soy el asistente.'));
  mockDescargar.mockResolvedValue(undefined);
});

describe('Asistente: pantalla vacía', () => {
  it('muestra el texto fijo, las sugerencias del arrendador y el botón Enviar deshabilitado', async () => {
    const { raiz } = await montarArrendador();
    expect(todo(raiz)).toContain(FIJO);
    for (const pregunta of [
      'Escribir un contrato en una frase',
      'Prepara los cobros',
      '¿Cómo me fue este año?',
      '¿Qué unidades tengo libres?',
    ]) {
      expect(hayBoton(raiz, pregunta)).toBe(true);
    }
    expect(hayBoton(raiz, 'Empezar de nuevo')).toBe(false);
    expect(deshabilitado(raiz, 'Enviar pregunta')).toBe(true);
  });

  it('las sugerencias del inquilino son las suyas', async () => {
    const { raiz } = await montarInquilino();
    for (const pregunta of [
      'Reportar un daño',
      '¿Cuándo es mi próximo pago?',
      '¿Con cuánto tiempo aviso que me voy?',
    ]) {
      expect(hayBoton(raiz, pregunta)).toBe(true);
    }
    expect(hayBoton(raiz, 'Prepara los cobros')).toBe(false);
  });

  it('la caja de texto tiene etiqueta accesible y admite hasta 1000 caracteres', async () => {
    const { raiz } = await montarArrendador();
    const campo = campoTexto(raiz);
    expect(campo.props.accessibilityLabel).toBe(CAMPO);
    expect(campo.props.maxLength).toBe(1000);
  });

  it('tocar una sugerencia la envía y deja disponibles las preguntas aún no usadas', async () => {
    const { raiz } = await montarArrendador();
    await act(async () => {
      botonDe(raiz, 'Prepara los cobros').props.onPress();
    });
    await esperar();
    expect(mockEnviar).toHaveBeenCalledTimes(1);
    expect(mockEnviar).toHaveBeenCalledWith({ mensaje: 'Prepara los cobros' });
    expect(hayBoton(raiz, 'Prepara los cobros')).toBe(false);
    expect(hayBoton(raiz, '¿Cómo me fue este año?')).toBe(true);
    expect(todo(raiz)).toContain('Hola, soy el asistente.');
  });
});

describe('Asistente: sugerencias con ejemplo y notas del campo', () => {
  it.each([
    ['arrendador', 'Escribir un contrato en una frase', /^Arrienda apto 101 /],
    ['inquilino', 'Reportar un daño', /llave del lavaplatos/],
  ])('%s: «%s» pone el ejemplo en el campo y no envía nada', async (rol, titulo, ejemplo) => {
    const { raiz } = await (rol === 'arrendador' ? montarArrendador() : montarInquilino());
    await act(async () => botonDe(raiz, titulo).props.onPress());
    expect(campoTexto(raiz).props.value).toMatch(ejemplo);
    expect(mockEnviar).not.toHaveBeenCalled();
  });

  it('no pisa lo que la persona ya escribió', async () => {
    const { raiz } = await montarArrendador();
    await escribirEn(raiz, CAMPO, 'Lo mío');
    await act(async () => botonDe(raiz, 'Escribir un contrato en una frase').props.onPress());
    expect(campoTexto(raiz).props.value).toBe('Lo mío');
  });

  it('recuerda no escribir cédulas siempre, y el dictado solo con el campo vacío', async () => {
    const { raiz } = await montarArrendador();
    const dictado = 'También puedes dictar con el micrófono del teclado.';
    expect(todo(raiz)).toEqual(expect.arrayContaining([dictado, 'No escribas cédulas ni teléfonos.']));
    await escribirEn(raiz, CAMPO, 'Hola');
    expect(todo(raiz)).not.toContain(dictado);
    expect(todo(raiz)).toContain('No escribas cédulas ni teléfonos.');
  });
});

describe('Asistente: enviar y esperar', () => {
  it('Enviar se habilita con texto, se deshabilita al vaciar y no manda mensajes en blanco', async () => {
    const { raiz } = await montarArrendador();
    expect(deshabilitado(raiz, 'Enviar pregunta')).toBe(true);
    await escribirEn(raiz, CAMPO, '   ');
    expect(deshabilitado(raiz, 'Enviar pregunta')).toBe(true);
    await act(async () => botonDe(raiz, 'Enviar pregunta').props.onPress());
    expect(mockEnviar).not.toHaveBeenCalled();
    await escribirEn(raiz, CAMPO, 'Hola');
    expect(deshabilitado(raiz, 'Enviar pregunta')).toBe(false);
  });

  it('muestra la pregunta y la ficha de respuesta y vacía el campo', async () => {
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'Prepara los cobros');
    expect(burbujas(raiz, 'persona')).toHaveLength(1);
    expect(burbujas(raiz, 'asistente')).toHaveLength(1);
    expect(burbujas(raiz, 'persona')[0].props.accessibilityLabel).toBe('Tú: Prepara los cobros');
    expect(burbujas(raiz, 'asistente')[0].props.accessibilityLabel).toBe(
      'Asistente: Hola, soy el asistente.',
    );
    expect(campoTexto(raiz).props.value).toBe('');
    expect(mockEnviar).toHaveBeenCalledWith({ mensaje: 'Prepara los cobros' });
  });

  it('mientras espera: "Revisando tus datos…", Enviar deshabilitado y el mensaje de la persona ya visible', async () => {
    let resolver!: (valor: unknown) => void;
    mockEnviar.mockReturnValue(new Promise((r) => (resolver = r)));
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'Hola');
    expect(todo(raiz)).toContain('Revisando tus datos…');
    expect(burbujas(raiz, 'persona')).toHaveLength(1);
    expect(deshabilitado(raiz, 'Enviando…')).toBe(true);

    // Un segundo envío durante la espera no se manda.
    await escribirEn(raiz, CAMPO, 'otra');
    await act(async () => botonDe(raiz, 'Enviando…').props.onPress());
    expect(mockEnviar).toHaveBeenCalledTimes(1);

    await act(async () => resolver(respuesta('Listo.')));
    await esperar();
    expect(todo(raiz)).not.toContain('Revisando tus datos…');
    expect(todo(raiz)).toContain('Listo.');
  });
});

describe('Asistente: errores', () => {
  it('503: "El asistente no está disponible por ahora", sin burbuja huérfana y con lo escrito de vuelta en el campo', async () => {
    mockEnviar.mockRejectedValue(
      new ErrorApi({ status: 503, codigo: 'IA_NO_DISPONIBLE', mensaje: 'x' }),
    );
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'Prepara los cobros');
    expect(todo(raiz)).toContain('El asistente no está disponible por ahora');
    expect(burbujas(raiz, 'persona')).toHaveLength(0);
    expect(campoTexto(raiz).props.value).toBe('Prepara los cobros');
    expect(todo(raiz)).not.toContain('Revisando tus datos…');
  });

  it('429: "Llegaste al límite de consultas del asistente; intenta más tarde"', async () => {
    mockEnviar.mockRejectedValue(
      new ErrorApi({ status: 429, codigo: 'IA_CUOTA_AGOTADA', mensaje: 'x' }),
    );
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'Hola');
    expect(todo(raiz)).toContain(
      'Llegaste al límite de consultas del asistente; intenta más tarde',
    );
  });

  it('un error de red usa el mensaje de siempre, y un reintento posterior limpia el error', async () => {
    mockEnviar.mockRejectedValueOnce(new ErrorSinConexion());
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'Hola');
    expect(todo(raiz).join(' ')).toContain('No hay conexión a internet');
    // El texto volvió al campo: se reenvía tal cual.
    expect(campoTexto(raiz).props.value).toBe('Hola');
    await act(async () => botonDe(raiz, 'Enviar pregunta').props.onPress());
    await esperar();
    expect(todo(raiz).join(' ')).not.toContain('No hay conexión a internet');
    expect(burbujas(raiz, 'asistente')).toHaveLength(1);
  });

  it('un mensaje que falló no queda en el historial del siguiente', async () => {
    mockEnviar.mockRejectedValueOnce(new ErrorApi({ status: 503, codigo: 'IA_NO_DISPONIBLE', mensaje: 'x' }));
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'primero');
    await act(async () => botonDe(raiz, 'Enviar pregunta').props.onPress());
    await esperar();
    // Segundo intento: la conversación empezó vacía (nada de "primero" en el historial).
    expect(mockEnviar).toHaveBeenLastCalledWith({ mensaje: 'primero' });
  });

  it('no registra el contenido de los mensajes en ningún log, ni siquiera cuando falla', async () => {
    const espias = (['log', 'info', 'warn', 'error', 'debug'] as const).map((n) =>
      jest.spyOn(console, n).mockImplementation(() => undefined),
    );
    mockEnviar.mockRejectedValueOnce(new ErrorApi({ status: 500, codigo: null, mensaje: 'secreto-del-servidor' }));
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'texto-privado-de-la-persona');
    await act(async () => botonDe(raiz, 'Enviar pregunta').props.onPress());
    await esperar();
    for (const e of espias) {
      const llamadas = JSON.stringify(e.mock.calls);
      expect(llamadas).not.toContain('texto-privado-de-la-persona');
      expect(llamadas).not.toContain('Hola, soy el asistente');
      expect(llamadas).not.toContain('secreto-del-servidor');
    }
  });
});

describe('Asistente: historial y nueva conversación', () => {
  it('manda el historial de los turnos anteriores en orden', async () => {
    mockEnviar
      .mockResolvedValueOnce(respuesta('uno-asistente'))
      .mockResolvedValueOnce(respuesta('dos-asistente'));
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'uno');
    await enviar(raiz, 'dos');
    expect(mockEnviar.mock.calls[1][0]).toEqual({
      mensaje: 'dos',
      historial: [
        { autor: 'USUARIO', texto: 'uno' },
        { autor: 'ASISTENTE', texto: 'uno-asistente' },
      ],
    });
  });

  it('manda solo los últimos 10 turnos (cada texto a 1500)', async () => {
    const largo = 'x'.repeat(1700);
    mockEnviar.mockImplementation(async () => respuesta(largo));
    const { raiz } = await montarArrendador();
    for (let i = 1; i <= 7; i++) await enviar(raiz, `pregunta ${i}`);
    // 7 envíos = 12 turnos antes del séptimo: se mandan los últimos 10.
    const cuerpo = mockEnviar.mock.calls[6][0] as {
      mensaje: string;
      historial: { autor: string; texto: string }[];
    };
    expect(cuerpo.mensaje).toBe('pregunta 7');
    expect(cuerpo.historial).toHaveLength(10);
    expect(cuerpo.historial[0]).toEqual({ autor: 'USUARIO', texto: 'pregunta 2' });
    expect(cuerpo.historial[9].autor).toBe('ASISTENTE');
    for (const turno of cuerpo.historial) expect(turno.texto.length).toBeLessThanOrEqual(1500);
    expect(cuerpo.historial[1].texto).toHaveLength(1500);
  });

  it('"Empezar de nuevo" aparece con mensajes, borra todo y el siguiente envío no lleva historial', async () => {
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'uno');
    expect(hayBoton(raiz, 'Empezar de nuevo')).toBe(true);
    await act(async () => botonDe(raiz, 'Empezar de nuevo').props.onPress());
    expect(burbujas(raiz, 'persona')).toHaveLength(0);
    expect(burbujas(raiz, 'asistente')).toHaveLength(0);
    expect(hayBoton(raiz, 'Empezar de nuevo')).toBe(false);
    // Vuelven las sugerencias.
    expect(hayBoton(raiz, 'Prepara los cobros')).toBe(true);
    await enviar(raiz, 'dos');
    expect(mockEnviar).toHaveBeenLastCalledWith({ mensaje: 'dos' });
  });

  it('una respuesta que llega después de "Empezar de nuevo" no reaparece', async () => {
    let resolver!: (valor: unknown) => void;
    mockEnviar.mockReturnValue(new Promise((r) => (resolver = r)));
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'uno');
    await act(async () => botonDe(raiz, 'Empezar de nuevo').props.onPress());
    await act(async () => resolver(respuesta('respuesta tardía')));
    await esperar();
    expect(todo(raiz)).not.toContain('respuesta tardía');
    expect(burbujas(raiz, 'asistente')).toHaveLength(0);
    expect(campoTexto(raiz).props.value).toBe('');
  });

  it('la conversación solo vive en memoria: al abrir la app de nuevo se pierde', async () => {
    const primera = await montarArrendador();
    await enviar(primera.raiz, 'uno');
    await act(async () => primera.raiz.unmount());
    const segunda = await montarArrendador();
    expect(burbujas(segunda.raiz, 'persona')).toHaveLength(0);
    await enviar(segunda.raiz, 'dos');
    expect(mockEnviar).toHaveBeenLastCalledWith({ mensaje: 'dos' });
  });
});

describe('Asistente: rol', () => {
  it('con un solo rol (el caso de hoy) no manda `rol`', async () => {
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'hola');
    expect('rol' in (mockEnviar.mock.calls[0][0] as object)).toBe(false);
  });

  it('con ambos roles manda el rol activo', async () => {
    const { raiz } = await montarArrendador(['arrendador', 'inquilino']);
    await enviar(raiz, 'hola');
    expect((mockEnviar.mock.calls[0][0] as { rol?: string }).rol).toBe('ARRENDADOR');

    const inq = await renderizarPantalla(
      <PantallaAsistente rol="inquilino" rolesDeLaSesion={['inquilino', 'arrendador']} />,
      sesionInquilino,
    );
    await enviar(inq.raiz, 'hola');
    expect((mockEnviar.mock.calls[1][0] as { rol?: string }).rol).toBe('INQUILINO');
  });
});

describe('Asistente: botones bajo la respuesta', () => {
  const ACCIONES = [
    {
      tipo: 'ABRIR_PANTALLA',
      etiqueta: 'Ver estado de cuenta',
      destino: { objeto: 'ESTADO_CUENTA', contratoId: 'c1' },
    },
    {
      tipo: 'ABRIR_PANTALLA',
      etiqueta: 'Ver contrato',
      destino: { objeto: 'CONTRATO', contratoId: 'c1' },
    },
  ];

  it('el botón navega a la pantalla del rol (arrendador)', async () => {
    mockEnviar.mockResolvedValue(respuesta('Te deben $1.500.000.', ACCIONES));
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'Prepara los cobros');
    await act(async () => botonDe(raiz, 'Ver estado de cuenta').props.onPress());
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/estado-cuenta',
      params: { id: 'c1' },
    });
  });

  it('el mismo destino lleva a la pantalla del inquilino cuando es inquilino', async () => {
    mockEnviar.mockResolvedValue(respuesta('Debes $1.500.000.', ACCIONES));
    const { raiz } = await montarInquilino();
    await enviar(raiz, '¿Cuánto debo?');
    await act(async () => botonDe(raiz, 'Ver estado de cuenta').props.onPress());
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/mi-contrato/[id]/estado-cuenta',
      params: { id: 'c1' },
    });
  });

  it('oculta sin fallar los botones sin destino para el rol o sin id, y no repite ni pasa de 5', async () => {
    mockEnviar.mockResolvedValue(
      respuesta('Listo.', [
        { tipo: 'ABRIR_PANTALLA', etiqueta: 'Ver pago', destino: { objeto: 'PAGO', pagoId: 'p1' } },
        { tipo: 'ABRIR_PANTALLA', etiqueta: 'Sin id', destino: { objeto: 'CONTRATO' } },
        ...Array.from({ length: 7 }, (_, i) => ({
          tipo: 'ABRIR_PANTALLA',
          etiqueta: `Contrato ${i % 6}`,
          destino: { objeto: 'CONTRATO', contratoId: `c${i % 6}` },
        })),
      ]),
    );
    const { raiz } = await montarInquilino();
    await enviar(raiz, 'hola');
    // El inquilino no tiene detalle de pago: "Ver pago" no está; sin id tampoco.
    expect(hayBoton(raiz, 'Ver pago')).toBe(false);
    expect(hayBoton(raiz, 'Sin id')).toBe(false);
    // 6 destinos distintos (y uno repetido): se muestran 5, sin repetir.
    const titulos = todo(raiz).filter((t) => /^Contrato \d$/.test(t));
    expect(titulos).toEqual(['Contrato 0', 'Contrato 1', 'Contrato 2', 'Contrato 3', 'Contrato 4']);
    expect(hayBoton(raiz, 'Contrato 0')).toBe(true);
  });

  it('abrir un documento pide la URL firmada AL TOCAR, la usa sin guardarla y no navega', async () => {
    mockEnviar.mockResolvedValue(
      respuesta('Aquí está.', [
        {
          tipo: 'ABRIR_DOCUMENTO',
          etiqueta: 'Abrir contrato (PDF)',
          destino: { objeto: 'DOCUMENTO_CONTRATO', contratoId: 'c1', documentoId: 'd2' },
        },
      ]),
    );
    mockListarDocumentos.mockResolvedValue([
      { id: 'd1', tipo: 'CONTRATO_ORIGINAL', version: 1, generado_en: 'x', hash_sha256: null, url_firmada: 'https://firmada.ejemplo/viejo' },
      { id: 'd2', tipo: 'OTROSI_INCREMENTO', version: 2, generado_en: 'x', hash_sha256: null, url_firmada: 'https://firmada.ejemplo/fresca' },
    ]);
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'contrato');
    // Antes de tocar no se ha pedido ningún documento.
    expect(mockListarDocumentos).not.toHaveBeenCalled();
    await act(async () => botonDe(raiz, 'Abrir contrato (PDF)').props.onPress());
    await esperar();
    expect(mockListarDocumentos).toHaveBeenCalledWith('c1');
    expect(mockDescargar).toHaveBeenCalledWith('https://firmada.ejemplo/fresca', 'contrato-c1-v2.pdf');
    expect(mockPush).not.toHaveBeenCalled();
    // La URL no queda en lo que se pinta.
    expect(todo(raiz).join(' ')).not.toContain('firmada.ejemplo');
  });

  it('el inquilino pide la lista de documentos de SU endpoint', async () => {
    mockEnviar.mockResolvedValue(
      respuesta('Aquí está.', [
        {
          tipo: 'ABRIR_DOCUMENTO',
          etiqueta: 'Abrir contrato (PDF)',
          destino: { objeto: 'DOCUMENTO_CONTRATO', contratoId: 'c1', documentoId: 'd1' },
        },
      ]),
    );
    mockListarDocumentosInquilino.mockResolvedValue([
      { id: 'd1', tipo: 'CONTRATO_ORIGINAL', version: 1, generado_en: 'x', hash_sha256: null, url_firmada: 'https://firmada.ejemplo/a' },
    ]);
    const { raiz } = await montarInquilino();
    await enviar(raiz, 'contrato');
    await act(async () => botonDe(raiz, 'Abrir contrato (PDF)').props.onPress());
    await esperar();
    expect(mockListarDocumentosInquilino).toHaveBeenCalledWith('c1');
    expect(mockListarDocumentos).not.toHaveBeenCalled();
    expect(mockDescargar).toHaveBeenCalledTimes(1);
  });

  it('documento que ya no está o sin URL: aviso claro, sin descargar', async () => {
    mockEnviar.mockResolvedValue(
      respuesta('Aquí.', [
        {
          tipo: 'ABRIR_DOCUMENTO',
          etiqueta: 'Abrir contrato (PDF)',
          destino: { objeto: 'DOCUMENTO_CONTRATO', contratoId: 'c1', documentoId: 'd9' },
        },
      ]),
    );
    mockListarDocumentos.mockResolvedValue([]);
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'contrato');
    await act(async () => botonDe(raiz, 'Abrir contrato (PDF)').props.onPress());
    await esperar();
    expect(todo(raiz)).toContain('El documento no está disponible por ahora.');
    expect(mockDescargar).not.toHaveBeenCalled();
  });

  it('una descarga fallida muestra un mensaje sin repetir ninguna URL', async () => {
    mockEnviar.mockResolvedValue(
      respuesta('Aquí.', [
        {
          tipo: 'ABRIR_DOCUMENTO',
          etiqueta: 'Abrir contrato (PDF)',
          destino: { objeto: 'DOCUMENTO_CONTRATO', contratoId: 'c1', documentoId: 'd1' },
        },
      ]),
    );
    mockListarDocumentos.mockResolvedValue([
      { id: 'd1', tipo: 'CONTRATO_ORIGINAL', version: 1, generado_en: 'x', hash_sha256: null, url_firmada: 'https://firmada.ejemplo/a' },
    ]);
    mockDescargar.mockRejectedValue(new ErrorDescarga());
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'contrato');
    await act(async () => botonDe(raiz, 'Abrir contrato (PDF)').props.onPress());
    await esperar();
    expect(todo(raiz)).toContain('No se pudo abrir el documento. Inténtalo de nuevo.');
    expect(todo(raiz).join(' ')).not.toContain('firmada.ejemplo');
  });
});

describe('Asistente: el texto se muestra tal cual y ningún enlace se abre', () => {
  const TEXTO =
    'Paga en https://malicioso.example/pagar o escribe a www.otro.example/x. Te deben $1.500.000 *negrita* [clic](http://a.b).';

  it('el texto de la respuesta aparece idéntico, sin interpretarse ni acortarse', async () => {
    mockEnviar.mockResolvedValue(respuesta(TEXTO));
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'hola');
    expect(todo(raiz)).toContain(TEXTO);
  });

  it('ningún elemento del texto responde al toque y nunca se llama a Linking.openURL', async () => {
    mockEnviar.mockResolvedValue(respuesta(TEXTO));
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'hola');
    const burbuja = burbujas(raiz, 'asistente')[0];
    // Dentro de la burbuja no hay nada pulsable ni con rol de enlace.
    const pulsables = burbuja.findAll(
      (n) =>
        typeof n.props.onPress === 'function' ||
        n.props.accessibilityRole === 'link' ||
        n.props.dataDetectorType !== undefined ||
        n.props.href !== undefined,
    );
    expect(pulsables).toHaveLength(0);
    expect(Linking.openURL).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('el texto de la persona tampoco se interpreta', async () => {
    const { raiz } = await montarArrendador();
    await enviar(raiz, 'mira https://yo.example');
    const burbuja = burbujas(raiz, 'persona')[0];
    expect(
      burbuja.findAll((n) => typeof n.props.onPress === 'function' || n.props.accessibilityRole === 'link'),
    ).toHaveLength(0);
    expect(Linking.openURL).not.toHaveBeenCalled();
  });
});
