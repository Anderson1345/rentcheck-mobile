// EA1 A11: los contratos por decidir, el paz y salvo completo y la hoja para la empresa de servicios.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import DecidirContrato from '../../app/(arrendador)/contrato/[id]/decidir';
import HojaParaLaEmpresa from '../../app/(arrendador)/contrato/[id]/hoja-empresa';
import PazYSalvoCompleto from '../../app/(arrendador)/contrato/[id]/paz-completo';
import PorDecidir from '../../app/(arrendador)/por-decidir';
import { destinoDeAlerta } from '../alertas/destino';
import { ErrorApi, ErrorTimeout } from '../api/cliente';
import type { ContratoPorDecidir } from '../api/decidir';
import { MENSAJE_AUN_NO_DISPONIBLE } from '../api/errores';
import type { VistaPreviaPazYSalvo } from '../api/recibos';
import { comoHaPagado, textoBaseLegal } from '../decidir/textos';
import { colaDeTareas } from '../inicio/cola';
import { crearToken } from '../pruebas/crearToken';
import { contratoListaEjemplo } from '../pruebas/datosContratos';
import { panelEjemplo } from '../pruebas/datosPanel';
import { navegacion } from '../pruebas/navegacion';
import { escribirEn, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { servidor } from '../pruebas/servidor';
import type { DatosSesion } from '../sesion/tipos';
import { descargarConSesionYCompartir } from '../utilidades/documentos';

jest.mock('../utilidades/documentos', () => ({
  ...jest.requireActual('../utilidades/documentos'),
  descargarConSesionYCompartir: jest.fn(async () => undefined),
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

const sesionDe = (rol: 'arrendador' | 'inquilino'): DatosSesion => ({
  token: crearToken({ id: 'x1', exp: 4_102_444_800 }),
  rol,
  usuario: { id: 'x1', nombre: 'Quien Mira', correo: 'mira@ejemplo.com' },
});
const montar = (pantalla: React.ReactElement, rol: 'arrendador' | 'inquilino' = 'arrendador') =>
  renderizarPantalla(pantalla, sesionDe(rol));
const fallo = (status: number, codigo: string | null, mensaje = 'x', detalles?: object) =>
  new ErrorApi({ status, codigo, mensaje, detalles } as ConstructorParameters<typeof ErrorApi>[0]);
const espera = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))));
const nodo = (raiz: ReactTestRenderer, testID: string, prop = 'onPress') =>
  raiz.root.findAll((n) => n.props.testID === testID && typeof n.props[prop] === 'function')[0];
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  await act(async () => nodo(raiz, testID).props.onPress());
  await espera();
};
const existe = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID).length > 0;
const textos = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');

const NOTA = 'Es el último día para avisar por escrito que no sigue. La ley pide una causal.';
const porDecidir = (extra: Partial<ContratoPorDecidir> = {}): ContratoPorDecidir => ({
  contrato_id: 'c1',
  unidad: 'Apto 302',
  inmueble: 'Calle 45 # 12-30',
  inquilino_nombre: 'Camilo Pardo',
  tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
  fecha_fin: '2027-02-28',
  fecha_limite: '2026-11-28',
  limite_vencido: false,
  nota: NOTA,
  base_legal: ['ley820-art22-num1-6-causales-arrendador', 'ley820-art23-requisitos-preaviso-arrendador'],
  pagos: { a_tiempo: 9, tarde: 0, debe: 0, por_confirmar: 0, deuda_centavos: 0 },
  aumento: null,
  sin_aumento_por: 'INCREMENTO_ANTES_DE_12_MESES',
  arreglos_abiertos: 0,
  desacuerdos_abiertos: 0,
  ...extra,
});
const local = porDecidir({
  contrato_id: 'c2',
  inquilino_nombre: 'Diana Pineda',
  unidad: 'Local 1',
  tipo_plantilla: 'LOCAL_COMERCIAL',
  fecha_limite: null,
  nota: 'La fecha para avisar depende de lo que diga el contrato.',
  base_legal: [],
  pagos: { a_tiempo: 7, tarde: 0, debe: 2, por_confirmar: 0, deuda_centavos: 260_000_000 },
});
const contrato = (extra = {}) => ({
  ...contratoListaEjemplo({ fecha_fin: '2027-02-28T00:00:00.000Z' }),
  aviso_no_renovacion: { puede_dar: true, puede_cancelar: false },
  ...extra,
});
const previa = (extra: Partial<VistaPreviaPazYSalvo> = {}): VistaPreviaPazYSalvo => ({
  procede: true,
  motivo: null,
  mensaje: null,
  grupos: {
    con_respaldo: [{ concepto: 'ARRIENDO', meses: ['2026-09'], texto: 'Arriendo: septiembre de 2026.' }],
    dice_arrendador: null,
    sin_comprobar: [
      { concepto: 'DEPOSITO', meses: [], texto: 'Depósitos o garantías, y cualquier otra cosa.' },
    ],
  },
  ...extra,
});
const EMITIR = 'POST /contratos/c1/paz-y-salvo';
const VISTA = 'GET /contratos/c1/paz-y-salvo/vista-previa';

beforeEach(() => {
  fijarReloj();
  jest.clearAllMocks();
  servidor.reiniciar();
  navegacion.reiniciar({ id: 'c1' });
  servidor
    .cuando('GET /contratos/por-decidir', [porDecidir(), local])
    .cuando('GET /contratos/c1', contrato())
    .cuando('GET /contratos/c1/paz-y-salvo', [])
    .cuando(VISTA, previa());
});
afterEach(restaurarReloj);

describe('los contratos por decidir', () => {
  it('Inicio avisa cuántos y hasta cuándo; un servidor viejo no los manda', () => {
    const base = panelEjemplo();
    const con = (cantidad: number, fecha: string | null) =>
      colaDeTareas({
        ...base,
        pendientes: {
          ...base.pendientes,
          contratos_por_decidir: { cantidad, fecha_limite_mas_cercana: fecha },
        },
      }).map((t) => [t.titulo, t.detalle]);
    expect(con(3, '2026-11-28')).toEqual([
      ['Decidir si siguen 3 contratos', 'Tienes hasta el 28 de noviembre de 2026'],
    ]);
    expect(con(1, null)).toEqual([['Decidir si sigue 1 contrato', 'Están cerca de terminar']]);
    expect(con(0, null)).toEqual([]);
    expect(colaDeTareas(base)).toEqual([]);
  });

  it('en el orden del servidor; sin fecha límite, su frase', async () => {
    const { raiz } = await montar(<PorDecidir />);
    await espera();
    const texto = textos(raiz);
    expect(texto).toContain('2 contratos por decidir');
    expect(texto).toContain('Decide a más tardar el 28 de noviembre de 2026');
    expect(texto).toContain('La fecha para avisar depende de lo que diga el contrato.');
    expect(texto).toContain('Debe 2 meses');
    expect(texto.indexOf('Camilo')).toBeLessThan(texto.indexOf('Diana'));
    await tocar(raiz, 'decidir-c2');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/decidir',
      params: { id: 'c2' },
    });
  });

  it.each([400, 404])('un servidor viejo responde %s y se dice claro', async (estado) => {
    servidor.cuando('GET /contratos/por-decidir', fallo(estado, null));
    const { raiz } = await montar(<PorDecidir />);
    await espera();
    expect(textosDe(raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
  });

  it('decidir: lo que hay que saber y las opciones, que abren lo de siempre', async () => {
    servidor.cuando('GET /contratos/por-decidir', [
      porDecidir({
        arreglos_abiertos: 2,
        desacuerdos_abiertos: 1,
        sin_aumento_por: null,
        aumento: {
          canon_actual_centavos: 250_000_000,
          canon_nuevo_centavos: 262_750_000,
          porcentaje: 5.1,
          fecha_efectiva: '2026-10-02T00:00:00.000Z',
          tope_canon_centavos: null,
          supera_tope_legal: false,
          advertencias_tope: [],
        },
      }),
    ]);
    const { raiz } = await montar(<DecidirContrato />);
    await espera();
    const texto = textos(raiz);
    for (const parte of [
      '¿Camilo sigue?',
      '9 meses',
      '2 arreglos sin resolver',
      '1 desacuerdo abierto',
      'Quedaría en $2.627.500 al mes',
    ]) {
      expect(texto).toContain(parte);
    }
    for (const [fila, pantalla] of [
      ['sigue-igual', 'prorroga'],
      ['sigue-con-aumento', 'incremento'],
    ]) {
      await tocar(raiz, fila);
      expect(navegacion.push).toHaveBeenLastCalledWith({
        pathname: `/contrato/[id]/${pantalla}`,
        params: { id: 'c1' },
      });
    }
  });

  it('no renovar: antes de ir al aviso se ven la nota y la base legal del servidor', async () => {
    const { raiz } = await montar(<DecidirContrato />);
    await espera();
    expect(textos(raiz)).toContain('Todavía no se cumplen 12 meses con este valor');
    expect(existe(raiz, 'ir-al-aviso')).toBe(false);
    await tocar(raiz, 'no-renovar');
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        NOTA,
        'Ley 820 de 2003, artículo 22, numerales 1 a 6',
        'Ley 820 de 2003, artículo 23',
      ]),
    );
    await tocar(raiz, 'ir-al-aviso');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]/aviso',
      params: { id: 'c1' },
    });
  });

  it('un contrato que ya no está por decidir lo dice', async () => {
    servidor.cuando('GET /contratos/por-decidir', []);
    const { raiz } = await montar(<DecidirContrato />);
    await espera();
    expect(textos(raiz)).toContain('Este contrato no está por decidir');
  });

  it('lo que está por confirmar no se cuenta como pagado', () => {
    const p = { a_tiempo: 5, tarde: 0, debe: 0, por_confirmar: 1, deuda_centavos: 0 };
    expect(comoHaPagado(p).texto).toBe('1 mes por confirmar');
    expect(comoHaPagado({ ...p, por_confirmar: 0 }).texto).toBe('Ha pagado a tiempo');
    expect(textoBaseLegal('otra-norma')).toBeNull();
  });

  it('la alerta abre la decisión, solo para quien arrienda', () => {
    const recurso = { tipo: 'CONTRATO' as const, id: 'c1', contrato_id: 'c1' };
    expect(destinoDeAlerta(recurso, 'arrendador', 'CONTRATO_POR_DECIDIR')).toEqual({
      pathname: '/contrato/[id]/decidir',
      params: { id: 'c1' },
    });
    expect(destinoDeAlerta(recurso, 'inquilino', 'CONTRATO_POR_DECIDIR')).toEqual({
      pathname: '/mi-contrato/[id]',
      params: { id: 'c1' },
    });
  });
});

describe('el paz y salvo completo', () => {
  async function llenar(raiz: ReactTestRenderer) {
    await escribirEn(raiz, '¿Cómo recibiste el lugar?', 'Limpio y sin daños');
    await act(async () => nodo(raiz, 'llaves-si', 'onElegir').props.onElegir());
    await act(async () => nodo(raiz, 'casilla-entiendo', 'onCambiar').props.onCambiar(true));
  }

  it('muestra los tres grupos y no deja crearlo hasta decir lugar, llaves y casilla', async () => {
    servidor.cuando(EMITIR, { id: 'd1', etiqueta: 'PS-000045' });
    const { raiz } = await montar(<PazYSalvoCompleto />);
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Con respaldo en RentCheck',
        'Arriendo: septiembre de 2026.',
        'Lo dices tú',
        'Sin comprobar',
        'Depósitos o garantías, y cualquier otra cosa.',
      ]),
    );
    await act(async () => nodo(raiz, 'casilla-entiendo', 'onCambiar').props.onCambiar(true));
    await tocar(raiz, 'boton-decision');
    expect(servidor.hechas(EMITIR)).toHaveLength(0);
    await llenar(raiz);
    await act(async () => {
      nodo(raiz, 'boton-decision').props.onPress();
      nodo(raiz, 'boton-decision').props.onPress();
    });
    await espera();
    expect(servidor.hechas(EMITIR).map((l) => l.cuerpo)).toEqual([
      {
        alcance: 'COMPLETO',
        estado_del_lugar: 'Limpio y sin daños',
        llaves_devueltas: true,
        // EA2 B1: cuántos juegos, puesto y a la vista.
        juegos_de_llaves: 1,
      },
    ]);
    expect(textos(raiz)).toContain('PS-000045');
  });

  it.each([
    ['PARTES_SIN_DAR', '/contrato/[id]/al-dia'],
    ['SALDO_ANTERIOR_PENDIENTE', '/contrato/[id]/saldo'],
    ['DEUDA_VENCIDA', '/contrato/[id]/estado-cuenta'],
  ] as const)('%s: explica por qué no y lleva a donde se arregla', async (motivo, pathname) => {
    servidor.cuando(VISTA, previa({ procede: false, motivo, mensaje: 'Falta algo.' }));
    const { raiz } = await montar(<PazYSalvoCompleto />);
    await espera();
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Todavía no se puede', 'Falta algo.']));
    expect(existe(raiz, 'boton-decision')).toBe(false);
    await tocar(raiz, 'ir-a-resolver');
    expect(navegacion.push).toHaveBeenCalledWith({ pathname, params: { id: 'c1' } });
  });

  it('si algo cambió, vuelve a mostrarlo y conserva lo escrito', async () => {
    servidor.cuando(EMITIR, fallo(409, 'PAZ_Y_SALVO_CAMBIO'));
    const { raiz } = await montar(<PazYSalvoCompleto />);
    await espera();
    await llenar(raiz);
    await tocar(raiz, 'boton-decision');
    expect(textos(raiz)).toContain('Algo cambió mientras se hacía');
    expect(servidor.hechas(VISTA)).toHaveLength(2);
    expect(nodo(raiz, 'casilla-entiendo', 'onCambiar').props.valor).toBe(false);
    expect(raiz.root.findAll((n) => n.props.value === 'Limpio y sin daños').length).toBeGreaterThan(0);
  });

  it('sin respuesta no dice que se creó', async () => {
    servidor.cuando(EMITIR, new ErrorTimeout());
    const { raiz } = await montar(<PazYSalvoCompleto />);
    await espera();
    await llenar(raiz);
    await tocar(raiz, 'boton-decision');
    expect(textos(raiz)).toContain('No pudimos confirmar si se emitió');
    expect(hayBoton(raiz, 'Ver los que ya hay')).toBe(true);
  });

  it('un servidor viejo lo dice claro', async () => {
    servidor.cuando(VISTA, fallo(404, null, 'Cannot GET /x'));
    const { raiz } = await montar(<PazYSalvoCompleto />);
    await espera();
    expect(textosDe(raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
  });
});

describe('la hoja para la empresa', () => {
  it('avisa que sola no alcanza y baja el PDF', async () => {
    const { raiz } = await montar(<HojaParaLaEmpresa />);
    await espera();
    expect(textos(raiz)).toContain('Esta hoja sola no alcanza');
    await tocar(raiz, 'descargar-pdf');
    expect(descargarConSesionYCompartir).toHaveBeenCalledWith(
      '/contratos/c1/hoja-empresa/pdf',
      'datos-para-la-empresa.pdf',
      'Descargar la hoja',
    );
  });

  it('en un local no se ofrece', async () => {
    servidor.cuando('GET /contratos/c1', contrato({ tipo_plantilla: 'LOCAL_COMERCIAL' }));
    const { raiz } = await montar(<HojaParaLaEmpresa />);
    await espera();
    expect(textos(raiz)).toContain('solo para arriendos de vivienda');
    expect(existe(raiz, 'descargar-pdf')).toBe(false);
  });
});
