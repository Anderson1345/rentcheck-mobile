// EA1-C C5: un mes de un arriendo, para los dos roles. Junta lo que estaba en «Todo al día» y en el cierre del mes.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import AlDiaArrendador from '../../app/(arrendador)/contrato/[id]/al-dia';
import CierreArrendador from '../../app/(arrendador)/contrato/[id]/cierre';
import MesArrendador from '../../app/(arrendador)/contrato/[id]/mes/[periodo]';
import AlDiaInquilino from '../../app/(inquilino)/mi-contrato/[id]/al-dia';
import CierreInquilino from '../../app/(inquilino)/mi-contrato/[id]/cierre';
import MesInquilino from '../../app/(inquilino)/mi-contrato/[id]/mes/[periodo]';
import { ErrorApi, ErrorTimeout } from '../api/cliente';
import type { PeriodoCuenta } from '../api/contratos';
import { MENSAJE_AUN_NO_DISPONIBLE } from '../api/errores';
import type { CierreMes } from '../api/historia';
import { crearToken } from '../pruebas/crearToken';
import { desacuerdoEjemplo, pagoEjemplo } from '../pruebas/datosPagos';
import {
  alDiaEjemplo,
  contratoDeServicios,
  facturaEjemplo,
  servicioEjemplo,
} from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { pulsar, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { servidor } from '../pruebas/servidor';
import { aspectoAlDia, loQueFaltaDelMes, textoServicio } from '../servicios/textos';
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
const espera = () => act(async () => void (await new Promise((r) => setTimeout(r, 60))));
const nodo = (raiz: ReactTestRenderer, testID: string, prop = 'onPress') =>
  raiz.root.findAll((n) => n.props.testID === testID && typeof n.props[prop] === 'function')[0];
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  await act(async () => nodo(raiz, testID).props.onPress());
  await espera();
};
const textos = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');
const puerta = (raiz: ReactTestRenderer, clave: string) =>
  nodo(raiz, `puerta-${clave}`, 'style')?.props.accessibilityLabel as string | undefined;
const existe = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID).length > 0;

const DE = { arrendador: '/contratos/c1', inquilino: '/inquilino/contratos/c1' };
const AL_DIA = alDiaEjemplo({
  arriendo: {
    estado: 'FALTA',
    valor_centavos: 130_000_000,
    pagado_centavos: 0,
    vence: '2026-10-05',
    dicho_por: null,
    con_comprobante: false,
  },
  servicios: [
    servicioEjemplo({ servicio: 'AGUA', modo: 'SE_REPARTE', estado: 'FALTA', valor_centavos: 5_457_500 }),
    servicioEjemplo({
      servicio: 'LUZ',
      estado: 'POR_CONFIRMAR',
      valor_centavos: 4_820_000,
      facturas: [
        facturaEjemplo({
          estado: 'POR_CONFIRMAR',
          pagada_en: '2026-10-01',
          pago_anotado_por: 'INQUILINO',
        }),
      ],
    }),
    servicioEjemplo({ servicio: 'GAS' }),
    servicioEjemplo({ servicio: 'INTERNET', modo: 'NO_HAY', estado: 'NO_LE_TOCA' }),
    servicioEjemplo({ servicio: 'ADMINISTRACION', modo: 'VA_EN_EL_ARRIENDO', estado: 'NO_LE_TOCA' }),
  ],
});

const cierreEjemplo = (extra: Partial<CierreMes> = {}): CierreMes => ({
  contrato_id: 'c1',
  mes: '2026-09',
  arriendo: alDiaEjemplo().arriendo,
  pagos: [
    {
      id: 'g1',
      monto_centavos: 130_000_000,
      fecha: '2026-09-04',
      estado: 'APROBADO',
      medio: 'TRANSFERENCIA',
      registrado_por: 'INQUILINO',
      con_comprobante: true,
      recibo: 12,
    },
  ],
  servicios: [servicioEjemplo({ estado: 'PAGADO', valor_centavos: 5_130_000, con_comprobante: true })],
  arreglos: [],
  desacuerdos: [],
  huella: 'k1',
  conformes: {
    arrendador: { estado: 'SIN_RESPONDER', aceptado_en: null },
    inquilino: { estado: 'VIGENTE', aceptado_en: '2026-10-01T15:00:00.000Z' },
  },
  aviso: null,
  ...extra,
});

const periodo = (mes: string, estado: PeriodoCuenta['estado']): PeriodoCuenta => ({
  periodo: `${mes}-01T00:00:00.000Z`,
  fechaLimite: `${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 130_000_000,
  estado,
  montoAprobadoCentavos: estado === 'PAGADO' ? 130_000_000 : 0,
});
const cuenta = (septiembre: PeriodoCuenta['estado'], octubre: PeriodoCuenta['estado']) => ({
  periodos: [periodo('2026-09', septiembre), periodo('2026-10', octubre)],
});
const recibo = (id: string, mes = '2026-09') => ({
  pago_id: id,
  periodo: `${mes}-01T00:00:00.000Z`,
  concepto: 'CANON',
  monto_centavos: 130_000_000,
  fecha_reportada: `${mes}-04T00:00:00.000Z`,
  recibo: null,
});
const ponerCuenta = (septiembre: PeriodoCuenta['estado'], octubre: PeriodoCuenta['estado']) => {
  for (const rol of ['arrendador', 'inquilino'] as const) {
    servidor.cuando(`GET ${DE[rol]}/estado-cuenta`, cuenta(septiembre, octubre));
  }
};
const PENDIENTES = 'GET /pagos?contratoId=c1&estado=PENDIENTE';
const abrir = (mes: string) => navegacion.reiniciar({ id: 'c1', periodo: mes });

beforeEach(() => {
  fijarReloj();
  jest.clearAllMocks();
  servidor.reiniciar();
  abrir('2026-10');
  ponerCuenta('PAGADO', 'PENDIENTE');
  servidor
    .cuando(PENDIENTES, [])
    .cuando('GET /pagos?contratoId=c1&estado=APROBADO', [])
    .cuando('GET /pagos/mios?contratoId=c1', []);
  for (const rol of ['arrendador', 'inquilino'] as const) {
    servidor
      .cuando(`GET ${DE[rol]}`, contratoDeServicios[rol])
      .cuando(`GET ${DE[rol]}/al-dia`, AL_DIA)
      .cuando(`GET ${DE[rol]}/al-dia?mes=2026-10`, AL_DIA)
      .cuando(`GET ${DE[rol]}/meses/2026-09/cierre`, cierreEjemplo())
      .cuando(`GET ${DE[rol]}/recibos`, [recibo('g1')]);
  }
});
afterEach(restaurarReloj);

describe('un mes que va en curso', () => {
  it('quien arrienda: qué falta, el arriendo con su valor y cada servicio con el suyo', async () => {
    const { raiz } = await montar(<MesArrendador />);
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Octubre', 'Julián, Apto 202', 'Faltan el arriendo y el agua']),
    );
    expect(puerta(raiz, 'ARRIENDO')).toBeUndefined();
    expect(textos(raiz)).toContain('Arriendo | $1.300.000 | Hasta el 5 de octubre');
    expect(puerta(raiz, 'LUZ')).toBe('Luz, $48.200, Por confirmar');
    expect(puerta(raiz, 'GAS')).toBe('Gas, Nadie ha subido el recibo');
    expect(puerta(raiz, 'ADMINISTRACION')).toBe('Administración, Va en el arriendo, No le toca');
    // Lo que no hay no ocupa lugar.
    expect(puerta(raiz, 'INTERNET')).toBeUndefined();
    // Todavía no se vence: no se cobra; lo que sigue es confirmar la luz. La conformidad es de un mes terminado.
    expect(existe(raiz, 'cobrar-arriendo')).toBe(false);
    expect(existe(raiz, 'de-acuerdo')).toBe(false);
    await tocar(raiz, 'revisar-servicio');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/servicio',
      params: { id: 'c1', servicio: 'LUZ', mes: '2026-10' },
    });
    await tocar(raiz, 'ya-me-pago');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/me-pago',
      params: { contratoId: 'c1', periodo: '2026-10-01' },
    });
    await tocar(raiz, 'cambiar-servicios');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]/servicios',
      params: { id: 'i1', unidadId: 'u1' },
    });
  });

  it('lo vencido se cobra; si ya envió un pago, se revisa ese', async () => {
    ponerCuenta('PAGADO', 'VENCIDO');
    const { raiz } = await montar(<MesArrendador />);
    await espera();
    await tocar(raiz, 'cobrar-arriendo');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/cobrar',
      params: { contratoId: 'c1' },
    });
    await act(async () => raiz.unmount());

    servidor.cuando(PENDIENTES, [
      pagoEjemplo('viejo', { concepto: 'SALDO_ANTERIOR' }),
      pagoEjemplo('p7'),
    ]);
    const { raiz: otra } = await montar(<MesArrendador />);
    await espera();
    expect(existe(otra, 'cobrar-arriendo')).toBe(false);
    expect(existe(otra, 'ya-me-pago')).toBe(false);
    expect(textos(otra)).toContain('Por revisar');
    await tocar(otra, 'revisar-pago');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/pago/[id]', params: { id: 'p7' } });
  });

  it('quien vive ahí ve lo mismo, sin cambiar quién paga, y paga lo suyo', async () => {
    const { raiz } = await montar(<MesInquilino />, 'inquilino');
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Octubre', 'Apto 202', 'Faltan el arriendo y el agua']),
    );
    expect(puerta(raiz, 'ADMINISTRACION')).toContain('No te toca');
    expect(existe(raiz, 'cambiar-servicios')).toBe(false);
    await tocar(raiz, 'pagar-arriendo');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/como-pagar',
      params: { contratoId: 'c1', periodo: '2026-10-01' },
    });
    // Los que se reparten siguen a la mano.
    await tocar(raiz, 'mis-partes');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]/partes',
      params: { id: 'c1' },
    });
  });

  it('con el arriendo pagado, quien vive ahí sube el recibo que le toca', async () => {
    ponerCuenta('PAGADO', 'PAGADO');
    servidor
      .cuando(`GET ${DE.inquilino}/al-dia?mes=2026-10`, {
        ...AL_DIA,
        arriendo: alDiaEjemplo().arriendo,
        servicios: AL_DIA.servicios.filter((s) => s.servicio !== 'AGUA'),
      })
      .cuando(`GET ${DE.inquilino}/recibos`, [recibo('g9', '2026-10')]);
    const { raiz } = await montar(<MesInquilino />, 'inquilino');
    await espera();
    await tocar(raiz, 'subir-recibo');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/mi-contrato/[id]/subir-recibo',
      params: { id: 'c1', servicio: 'GAS', mes: '2026-10' },
    });
    // Tocar el arriendo abre su recibo.
    await tocar(raiz, 'puerta-ARRIENDO');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]/recibo',
      params: { id: 'c1', pagoId: 'g9' },
    });
  });

  it('un pago en el que no coinciden no se ve pagado, ni se cobra, y lleva a las dos versiones', async () => {
    ponerCuenta('PAGADO', 'PAGADO');
    servidor
      .cuando(`GET ${DE.arrendador}/al-dia?mes=2026-10`, alDiaEjemplo({ servicios: [servicioEjemplo()] }))
      .cuando('GET /pagos?contratoId=c1&estado=APROBADO', [
        pagoEjemplo('p8', {
          estado: 'APROBADO',
          situacion: 'EN_DESACUERDO',
          desacuerdo: desacuerdoEjemplo(),
        }),
      ])
      .cuando(`GET ${DE.arrendador}/recibos`, [recibo('p8', '2026-10')]);
    const { raiz } = await montar(<MesArrendador />);
    await espera();
    expect(textos(raiz)).toContain('$1.300.000 | No coinciden');
    expect(textos(raiz)).not.toContain('Todo está pagado');
    await tocar(raiz, 'mes-no-coincide');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/pago/[id]', params: { id: 'p8' } });
    // El recibo sigue ahí.
    expect(existe(raiz, 'ver-recibo')).toBe(true);
  });

  it('sin servicios dichos: solo el arriendo y «Agregar los servicios»', async () => {
    servidor.cuando(`GET ${DE.arrendador}/al-dia?mes=2026-10`, alDiaEjemplo());
    const { raiz } = await montar(<MesArrendador />);
    await espera();
    await tocar(raiz, 'agregar-servicios');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]/servicios',
      params: { id: 'i1', unidadId: 'u1' },
    });
    await act(async () => raiz.unmount());
    servidor.cuando(`GET ${DE.inquilino}/al-dia?mes=2026-10`, alDiaEjemplo());
    const { raiz: suya } = await montar(<MesInquilino />, 'inquilino');
    await espera();
    expect(textosDe(suya)).toContain('Rodrigo todavía no ha dicho quién paga cada servicio.');
  });

  it('un servidor viejo: el arriendo sale del estado de cuenta y los servicios lo dicen', async () => {
    servidor.cuando(`GET ${DE.arrendador}/al-dia?mes=2026-10`, fallo(404, null, 'Cannot GET /x'));
    const { raiz } = await montar(<MesArrendador />);
    await espera();
    expect(textos(raiz)).toContain('Arriendo | $1.300.000 | Hasta el 5 de octubre');
    expect(textosDe(raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
  });

  it('un mes de antes del arriendo lo explica y lleva a los demás', async () => {
    abrir('2026-08');
    servidor
      .cuando(`GET ${DE.arrendador}/meses/2026-08/cierre`, fallo(400, 'MES_FUERA_DEL_CONTRATO'))
      .cuando(`GET ${DE.arrendador}/al-dia?mes=2026-08`, fallo(400, 'MES_FUERA_DEL_CONTRATO'));
    const { raiz } = await montar(<MesArrendador />);
    await espera();
    expect(textosDe(raiz)).toContain('De agosto de 2026 no hay cuentas');
    await pulsar(raiz, 'Ver los otros meses');
    expect(navegacion.replace).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/estado-cuenta',
      params: { id: 'c1' },
    });
  });

  it('un mes que no se entiende va a los pagos', async () => {
    abrir('cualquiera');
    const { raiz } = await montar(<MesInquilino />, 'inquilino');
    expect(textos(raiz)).toContain('/mi-contrato/[id]/estado-cuenta');
  });
});

describe('lo que falta, en una línea', () => {
  const de = (extra: Parameters<typeof alDiaEjemplo>[0], ...mas: unknown[]) =>
    loQueFaltaDelMes(alDiaEjemplo(extra), 'arrendador', ...(mas as []));

  it('un estado o un servicio que la app no conoce se ve neutro y nunca pagado', () => {
    const raro = 'EN_ESTUDIO' as never;
    expect(aspectoAlDia(raro, 'arrendador')).toEqual({ texto: 'Por verificar', tono: 'apoyo' });
    expect(textoServicio('TELEVISION' as never).nombre).toBe('Otro servicio');
    expect(de({ servicios: [servicioEjemplo({ estado: raro })] })).toEqual({
      texto: 'Falta verificar algo',
      tema: 'gris',
      completo: false,
    });
  });

  it('sin recibo no es deuda, ni solo ni con lo demás pagado', () => {
    expect(de({ servicios: [servicioEjemplo()] })).toEqual({
      texto: 'Nadie ha subido el recibo de la luz',
      tema: 'gris',
      completo: false,
    });
    expect(aspectoAlDia('SIN_RECIBO', 'inquilino').tono).toBe('apoyo');
  });

  it('solo dice que todo está pagado si lo está y nada quedó por aclarar', () => {
    const pagado = servicioEjemplo({ estado: 'PAGADO' });
    expect(de({ servicios: [pagado] })).toMatchObject({ texto: 'Todo está pagado', completo: true });
    expect(de({ servicios: [pagado] }, { noCoincide: true })).toMatchObject({ texto: null, completo: false });
    expect(de({ servicios: [servicioEjemplo({ estado: 'POR_CONFIRMAR' })] })).toMatchObject({
      texto: 'Te toca revisar la luz',
      completo: false,
    });
  });

  it('con más de tres, dice cuántas; un arriendo que no se ha vencido no va en rojo', () => {
    const arriendo = { ...alDiaEjemplo().arriendo, estado: 'FALTA' as const };
    const servicios = (['LUZ', 'AGUA', 'GAS'] as const).map((servicio) =>
      servicioEjemplo({ servicio, estado: 'FALTA' }),
    );
    expect(de({ arriendo, servicios }).texto).toBe('Faltan 4 cosas');
    expect(de({ arriendo }, { tarde: false })).toMatchObject({
      texto: 'Falta el arriendo',
      tema: 'ambarSuave',
    });
    expect(de({ arriendo }, { tarde: true }).tema).toBe('rojoSuave');
  });
});

describe('los avisos y los enlaces de antes', () => {
  it.each([
    ['el cierre', <CierreArrendador key="a" />, 'arrendador', 'contrato'],
    ['el cierre', <CierreInquilino key="b" />, 'inquilino', 'mi-contrato'],
    ['«Todo al día»', <AlDiaArrendador key="c" />, 'arrendador', 'contrato'],
    ['«Todo al día»', <AlDiaInquilino key="d" />, 'inquilino', 'mi-contrato'],
  ] as const)('%s con su mes llega a ese mes', async (_, pantalla, rol, base) => {
    navegacion.reiniciar({ id: 'c1', mes: '2026-09' });
    const { raiz } = await montar(pantalla, rol);
    expect(textos(raiz)).toContain(
      `redirige:${JSON.stringify({ pathname: `/${base}/[id]/mes/[periodo]`, params: { id: 'c1', periodo: '2026-09' } })}`,
    );
    expect(servidor.llamadas).toHaveLength(0);
  });

  it('sin mes, va al que diga el servidor y no lo vuelve a pedir', async () => {
    navegacion.reiniciar({ id: 'c1' });
    const { raiz, cliente } = await montar(<AlDiaInquilino />, 'inquilino');
    await espera();
    expect(textos(raiz)).toContain('"periodo":"2026-10"');
    expect(cliente.getQueryData(['inquilino', 'contrato', 'c1', 'al-dia', '2026-10'])).toEqual(AL_DIA);
  });

  it('si no se pudo saber, lo dice y se puede reintentar', async () => {
    navegacion.reiniciar({ id: 'c1' });
    servidor.cuando(`GET ${DE.arrendador}/al-dia`, fallo(404, null, 'Cannot GET /x'));
    const { raiz } = await montar(<AlDiaArrendador />);
    await espera();
    expect(textosDe(raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
  });
});

describe('un mes que ya terminó', () => {
  beforeEach(() => abrir('2026-09'));
  const ACEPTAR = `POST ${DE.arrendador}/meses/2026-09/cierre/conforme`;

  it('dice cómo quedó cada cosa y quién está de acuerdo', async () => {
    const { raiz } = await montar(<MesArrendador />);
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Septiembre',
        'Todo está pagado',
        'Pagado el 4 de septiembre',
        'Está bien',
        'Julián: De acuerdo, 1 de octubre de 2026',
      ]),
    );
    const conforme = cierreEjemplo({
      conformes: {
        arrendador: { estado: 'VIGENTE', aceptado_en: '2026-10-02T15:00:00.000Z' },
        inquilino: { estado: 'VIGENTE', aceptado_en: '2026-10-01T15:00:00.000Z' },
      },
    });
    servidor.cuando(ACEPTAR, () => {
      servidor.cuando(`GET ${DE.arrendador}/meses/2026-09/cierre`, conforme);
      return conforme;
    });
    await act(async () => {
      nodo(raiz, 'de-acuerdo').props.onPress();
      nodo(raiz, 'de-acuerdo').props.onPress();
    });
    await espera();
    expect(servidor.hechas(ACEPTAR).map((l) => l.cuerpo)).toEqual([{ huella: 'k1' }]);
    expect(existe(raiz, 'de-acuerdo')).toBe(false);
  });

  it('CIERRE_CAMBIO: vuelve a mostrarlo y solo acepta lo que se vio', async () => {
    servidor.cuando(ACEPTAR, (l: { cuerpo: { huella: string } }) =>
      l.cuerpo.huella === 'k2' ? cierreEjemplo() : fallo(409, 'CIERRE_CAMBIO'),
    );
    const { raiz } = await montar(<MesArrendador />);
    await espera();
    servidor.cuando(
      `GET ${DE.arrendador}/meses/2026-09/cierre`,
      cierreEjemplo({
        huella: 'k2',
        arriendo: { ...alDiaEjemplo().arriendo, estado: 'FALTA', pagado_centavos: 0 },
      }),
    );
    await tocar(raiz, 'de-acuerdo');
    expect(textos(raiz)).toContain('Míralo otra vez');
    expect(textos(raiz)).toContain('Falta el arriendo');
    await tocar(raiz, 'de-acuerdo');
    expect(servidor.hechas(ACEPTAR).map((l) => l.cuerpo)).toEqual([{ huella: 'k1' }, { huella: 'k2' }]);
  });

  it('si cambió después de aceptarlo, lo dice y se puede volver a responder', async () => {
    servidor.cuando(
      `GET ${DE.inquilino}/meses/2026-09/cierre`,
      cierreEjemplo({
        aviso: 'Cambió después de que lo aceptaron.',
        conformes: {
          arrendador: { estado: 'SIN_RESPONDER', aceptado_en: null },
          inquilino: { estado: 'CAMBIO', aceptado_en: '2026-10-01T15:00:00.000Z' },
        },
      }),
    );
    const { raiz } = await montar(<MesInquilino />, 'inquilino');
    await espera();
    expect(textos(raiz)).toContain('Cambió después de que lo aceptaron.');
    expect(textos(raiz)).toContain('Estuviste de acuerdo el 1 de octubre de 2026, pero después algo cambió');
    expect(textos(raiz)).toContain('Está bien con el cambio');
    await pulsar(raiz, 'Algo no está bien');
    await tocar(raiz, 'corregir-LUZ');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/mi-contrato/[id]/servicio',
      params: { id: 'c1', servicio: 'LUZ', mes: '2026-09' },
    });
  });

  it('si para el servidor el mes no termina, se ve como va y sin «Está bien»', async () => {
    servidor
      .cuando(`GET ${DE.arrendador}/meses/2026-09/cierre`, fallo(400, 'MES_SIN_TERMINAR'))
      .cuando(`GET ${DE.arrendador}/al-dia?mes=2026-09`, alDiaEjemplo({ mes: '2026-09' }));
    const { raiz } = await montar(<MesArrendador />);
    await espera();
    expect(textos(raiz)).toContain('Todo está pagado');
    expect(existe(raiz, 'de-acuerdo')).toBe(false);
    expect(existe(raiz, 'descargar-pdf')).toBe(false);
  });

  it('se acepta lo que se ve: también los arreglos y lo que no coincidía', async () => {
    servidor.cuando(
      `GET ${DE.arrendador}/meses/2026-09/cierre`,
      cierreEjemplo({
        arreglos: [
          { estado: 'RESUELTO' },
          { estado: 'PENDIENTE' },
        ] as unknown as CierreMes['arreglos'],
        desacuerdos: [
          { id: 'd1', tipo: 'NO_LO_RECIBI', pago_id: 'g1', servicio: null, abierto: true },
        ] as unknown as CierreMes['desacuerdos'],
      }),
    );
    const { raiz } = await montar(<MesArrendador />);
    await espera();
    expect(textos(raiz)).toContain('2 arreglos | 1 sin resolver al terminar el mes');
    expect(textos(raiz)).toContain('En 1 cosa no coincidían | 1 sigue sin aclarar');
  });

  it('el PDF que falla lo dice y se puede reintentar', async () => {
    (descargarConSesionYCompartir as jest.Mock).mockRejectedValueOnce(new ErrorTimeout());
    const { raiz } = await montar(<MesArrendador />);
    await espera();
    await tocar(raiz, 'descargar-pdf');
    await tocar(raiz, 'descargar-pdf');
    expect(descargarConSesionYCompartir).toHaveBeenCalledTimes(2);
    expect(descargarConSesionYCompartir).toHaveBeenLastCalledWith(
      '/contratos/c1/meses/2026-09/cierre/pdf',
      'cierre-2026-09.pdf',
      'Descargar el resumen',
    );
  });
});
