// EA1 A8: «Todo al día», quién paga cada cosa y los recibos de los servicios, para los dos roles.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import AlDiaArrendador from '../../app/(arrendador)/contrato/[id]/al-dia';
import AnularArrendador from '../../app/(arrendador)/contrato/[id]/anular-recibo';
import ServicioArrendador from '../../app/(arrendador)/contrato/[id]/servicio';
import QuienPaga from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/quien-paga';
import Servicios from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/servicios';
import AlDiaInquilino from '../../app/(inquilino)/mi-contrato/[id]/al-dia';
import PagoInquilino from '../../app/(inquilino)/mi-contrato/[id]/pago-recibo';
import ServicioInquilino from '../../app/(inquilino)/mi-contrato/[id]/servicio';
import SubirInquilino from '../../app/(inquilino)/mi-contrato/[id]/subir-recibo';
import { ErrorApi, ErrorTimeout } from '../api/cliente';
import { MENSAJE_AUN_NO_DISPONIBLE } from '../api/errores';
import { SelectorComprobante } from '../componentes/pagos/SelectorComprobante';
import { Fila } from '../componentes/v6/Listas';
import { FilaAlDia } from '../componentes/v6/servicios/FilaAlDia';
import { ServiciosPorConfirmar } from '../componentes/v6/servicios/PorConfirmar';
import { crearToken } from '../pruebas/crearToken';
import {
  alDiaEjemplo,
  contratoDeServicios,
  facturaEjemplo,
  servicioEjemplo,
} from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { campoDe, escribirEn, hayBoton, pulsar, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, HOY_PRUEBAS, restaurarReloj } from '../pruebas/reloj';
import { servidor } from '../pruebas/servidor';
import { aspectoAlDia, resumenDelMes, textoServicio, tipoDeArchivo } from '../servicios/textos';
import type { DatosSesion } from '../sesion/tipos';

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
const escoger = (raiz: ReactTestRenderer, testID: string, clave: string) =>
  act(async () => nodo(raiz, testID, 'onCambiar').props.onCambiar(clave));
const existe = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID).length > 0;
const casilla = (raiz: ReactTestRenderer, clave: string) =>
  nodo(raiz, `casilla-${clave}`)?.props.accessibilityLabel as string | undefined;
const ponerValor = (raiz: ReactTestRenderer, centavos: number) =>
  act(async () =>
    raiz.root
      .find((n) => n.props.etiqueta === 'Valor' && 'valorCentavos' in n.props)
      .props.onCambio(centavos),
  );
const ponerArchivo = (raiz: ReactTestRenderer, cual: number, uri: string) =>
  act(async () =>
    raiz.root.findAllByType(SelectorComprobante)[cual].props.onCambio({
      uri,
      name: 'comprobante.jpg',
      type: 'image/jpeg',
      nombreVisible: 'hoja.jpg',
    }),
  );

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

beforeEach(() => {
  fijarReloj();
  jest.clearAllMocks();
  servidor.reiniciar();
  navegacion.reiniciar({ id: 'c1' });
  for (const rol of ['arrendador', 'inquilino'] as const) {
    servidor
      .cuando(`GET ${DE[rol]}`, contratoDeServicios[rol])
      .cuando(`GET ${DE[rol]}/al-dia`, AL_DIA)
      .cuando(`GET ${DE[rol]}/al-dia?mes=2026-10`, AL_DIA);
  }
});
afterEach(restaurarReloj);

describe('el tablero', () => {
  it('quien arrienda: qué falta, qué está por confirmar y lo que nadie ha subido no es deuda', async () => {
    const { raiz } = await montar(<AlDiaArrendador />);
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Octubre de Julián',
        'Faltan 2 de 4',
        'Apto 202. El arriendo y el agua',
        'Julián ve este mismo tablero.',
      ]),
    );
    expect(casilla(raiz, 'ARRIENDO')).toBe('Arriendo, $1.300.000, Falta');
    expect(casilla(raiz, 'LUZ')).toBe('Luz, $48.200, Por confirmar');
    expect(casilla(raiz, 'GAS')).toBe('Gas, Nadie ha subido el recibo');
    expect(casilla(raiz, 'ADMINISTRACION')).toBe('Administración, Va en el arriendo, No le toca');
    // Lo que no hay no ocupa lugar.
    expect(casilla(raiz, 'INTERNET')).toBeUndefined();
    // Todavía no se vence: no se cobra; lo que sigue es confirmar la luz.
    expect(existe(raiz, 'cobrar-arriendo')).toBe(false);
    await tocar(raiz, 'revisar-servicio');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/servicio',
      params: { id: 'c1', servicio: 'LUZ', mes: '2026-10' },
    });
    await tocar(raiz, 'pagos-y-recibos');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]/estado-cuenta',
      params: { id: 'c1' },
    });
  });

  it('lo vencido se cobra', async () => {
    servidor.cuando('GET /contratos/c1/al-dia', {
      ...AL_DIA,
      arriendo: { ...AL_DIA.arriendo, vence: '2026-10-01' },
    });
    const { raiz } = await montar(<AlDiaArrendador />);
    await espera();
    await tocar(raiz, 'cobrar-arriendo');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/cobrar',
      params: { contratoId: 'c1' },
    });
  });

  it('quien vive ahí ve lo mismo, sin «Cambiar», y sube el recibo que le toca', async () => {
    servidor.cuando(`GET ${DE.inquilino}/al-dia`, {
      ...AL_DIA,
      arriendo: alDiaEjemplo().arriendo,
    });
    const { raiz } = await montar(<AlDiaInquilino />, 'inquilino');
    await espera();
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Tu octubre', 'Falta 1 de 4']));
    expect(casilla(raiz, 'ADMINISTRACION')).toContain('No te toca');
    expect(existe(raiz, 'cambiar-servicios')).toBe(false);
    await tocar(raiz, 'subir-recibo');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/mi-contrato/[id]/subir-recibo',
      params: { id: 'c1', servicio: 'GAS', mes: '2026-10' },
    });
  });

  it('otro mes: hacia atrás hasta el primero y de vuelta', async () => {
    servidor
      .cuando('GET /contratos/c1/al-dia?mes=2026-09', alDiaEjemplo({ mes: '2026-09' }))
      .cuando('GET /contratos/c1/al-dia?mes=2026-08', fallo(400, 'MES_FUERA_DEL_CONTRATO'));
    const { raiz } = await montar(<AlDiaArrendador />);
    await espera();
    expect(existe(raiz, 'mes-siguiente')).toBe(false);
    await tocar(raiz, 'mes-anterior');
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Septiembre de Julián', 'Todo al día', 'Octubre de 2026']),
    );
    await tocar(raiz, 'mes-anterior');
    expect(textosDe(raiz)).toContain('De agosto de 2026 no hay cuentas');
    await pulsar(raiz, 'Volver a este mes');
    expect(textosDe(raiz)).toContain('Octubre de Julián');
  });

  it('sin servicios dichos invita a decirlo, no muestra un tablero vacío', async () => {
    servidor.cuando('GET /contratos/c1/al-dia', alDiaEjemplo());
    const { raiz } = await montar(<AlDiaArrendador />);
    await espera();
    expect(existe(raiz, 'invitar-servicios')).toBe(true);
    await pulsar(raiz, 'Decirlo');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]/servicios',
      params: { id: 'i1', unidadId: 'u1' },
    });
  });

  it('un servidor viejo: en la unidad queda «Pagos y recibos» y la pantalla lo dice', async () => {
    servidor.cuando('GET /contratos/c1/al-dia', fallo(404, null, 'Cannot GET /contratos/c1/al-dia'));
    const fila = await montar(
      <FilaAlDia rol="arrendador" contratoId="c1" sinTablero={<Fila titulo="Pagos y recibos" />} />,
    );
    await espera();
    expect(textosDe(fila.raiz)).toEqual(['Pagos y recibos']);
    await act(async () => fila.raiz.unmount());
    const { raiz } = await montar(<AlDiaArrendador />);
    await espera();
    expect(textosDe(raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
  });

  it('un estado o un servicio que la app no conoce se ve neutro y nunca «al día»', () => {
    const raro = 'EN_ESTUDIO' as never;
    expect(aspectoAlDia(raro, 'arrendador')).toEqual({ texto: 'Por verificar', tono: 'gris' });
    expect(textoServicio('TELEVISION' as never).nombre).toBe('Otro servicio');
    const resumen = resumenDelMes(alDiaEjemplo({ servicios: [servicioEjemplo({ estado: raro })] }));
    expect(resumen.cifra).toBe('Por verificar');
  });

  it('sin recibo no es deuda, ni solo ni con lo demás pagado', () => {
    const resumen = resumenDelMes(alDiaEjemplo({ servicios: [servicioEjemplo()] }));
    expect(resumen).toMatchObject({ cifra: '1 sin recibo', tono: 'apoyo' });
    expect(resumen.cuales).toBe('Nadie ha subido el recibo de la luz');
    expect(aspectoAlDia('SIN_RECIBO', 'inquilino').tono).toBe('gris');
  });
});

describe('quién paga cada cosa', () => {
  const RUTA = '/inmuebles/i1/unidades/u1/servicios';
  const LISTA = {
    unidad_id: 'u1',
    servicios: [
      {
        servicio: 'LUZ',
        actual: { modo: 'QUIEN_VIVE_AHI', numero_cuenta: '889', desde: '2026-08' },
        proximos: [{ modo: 'VA_EN_EL_ARRIENDO', numero_cuenta: null, desde: '2026-12' }],
      },
      { servicio: 'ADMINISTRACION', actual: null, proximos: [] },
    ],
  };
  beforeEach(() => {
    navegacion.reiniciar({ id: 'i1', unidadId: 'u1', servicio: 'LUZ' });
    servidor.cuando(`GET ${RUTA}`, LISTA);
  });

  it('la lista dice lo que rige, lo que viene y lo que falta', async () => {
    const { raiz } = await montar(<Servicios />);
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Paga quien vive ahí\nDesde diciembre de 2026: va en el arriendo',
        'Falta decirlo',
      ]),
    );
  });

  it('cambia desde el mes que viene y conserva el número de cuenta', async () => {
    servidor.cuando(`POST ${RUTA}`, LISTA);
    const { raiz } = await montar(<QuienPaga />);
    await espera();
    await act(async () => nodo(raiz, 'modo-SE_REPARTE', 'onElegir').props.onElegir());
    await escoger(raiz, 'desde', 'siguiente');
    await tocar(raiz, 'guardar-servicio');
    expect(servidor.hechas(`POST ${RUTA}`)[0].cuerpo).toEqual({
      servicios: [{ servicio: 'LUZ', modo: 'SE_REPARTE', numero_cuenta: '889' }],
      desde: '2026-11',
    });
    expect(navegacion.back).toHaveBeenCalledTimes(1);
  });

  it('la administración no se reparte', async () => {
    navegacion.reiniciar({ id: 'i1', unidadId: 'u1', servicio: 'ADMINISTRACION' });
    const { raiz } = await montar(<QuienPaga />);
    await espera();
    expect(existe(raiz, 'modo-SE_REPARTE')).toBe(false);
    await tocar(raiz, 'guardar-servicio');
    expect(textosDe(raiz)).toContain('Escoge una.');
  });
});

describe('subir un recibo', () => {
  const SUBIR = `POST ${DE.inquilino}/facturas-servicio`;
  beforeEach(() =>
    navegacion.reiniciar({ id: 'c1', servicio: 'LUZ', mes: '2026-10' }),
  );
  async function llenar(raiz: ReactTestRenderer) {
    await ponerArchivo(raiz, 0, 'file:///recibo.jpg');
    await ponerValor(raiz, 4_820_000);
    await escoger(raiz, 'ya-se-pago', 'si');
  }

  it('sin decir si ya se pagó no se envía', async () => {
    const { raiz } = await montar(<SubirInquilino />, 'inquilino');
    await espera();
    await tocar(raiz, 'guardar-recibo');
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Escribe cuánto dice el recibo.', 'Di si ya se pagó.']),
    );
    expect(servidor.hechas(SUBIR)).toHaveLength(0);
  });

  it('pagado y sin comprobante: queda por confirmar y no dice que está al día', async () => {
    servidor.cuando(SUBIR, facturaEjemplo({ estado: 'POR_CONFIRMAR', pagada_en: HOY_PRUEBAS }));
    const { raiz } = await montar(<SubirInquilino />, 'inquilino');
    await espera();
    await llenar(raiz);
    await tocar(raiz, 'guardar-recibo');
    const [llamada] = servidor.hechas(SUBIR);
    expect(llamada).toMatchObject({
      campo: 'foto',
      cuerpo: {
        servicio: 'LUZ',
        mes: '2026-10',
        valor_centavos: '4820000',
        pagada_en: HOY_PRUEBAS,
      },
    });
    expect(textosDe(raiz)).toContain('Falta que Rodrigo confirme');
    expect(textosDe(raiz).join(' ')).not.toContain('ya está al día');
  });

  it('con foto y comprobante son dos envíos; si falla el segundo no se sube otra vez el recibo', async () => {
    const PAGO = `POST ${DE.inquilino}/facturas-servicio/f1/pago`;
    servidor.cuando(SUBIR, facturaEjemplo()).cuando(PAGO, new ErrorTimeout());
    const { raiz } = await montar(<SubirInquilino />, 'inquilino');
    await espera();
    await llenar(raiz);
    await ponerArchivo(raiz, 1, 'file:///pago.jpg');
    await tocar(raiz, 'guardar-recibo');
    expect(servidor.hechas(SUBIR)[0].cuerpo).not.toHaveProperty('pagada_en');
    expect(textosDe(raiz)).toContain('El recibo ya quedó guardado');
    servidor.cuando(PAGO, facturaEjemplo({ estado: 'PAGADO', con_comprobante: true }));
    await tocar(raiz, 'reintentar-comprobante');
    expect(servidor.hechas(SUBIR)).toHaveLength(1);
    expect(servidor.hechas(PAGO)).toHaveLength(2);
    expect(textosDe(raiz)).toContain('La luz ya está al día');
  });

  it('un posible repetido pregunta; «Es otro» lo guarda con la misma clave', async () => {
    servidor.cuando(SUBIR, (l: { cuerpo: { confirmar_repetida?: string } }) =>
      l.cuerpo.confirmar_repetida
        ? facturaEjemplo()
        : fallo(409, 'POSIBLE_FACTURA_REPETIDA', 'x', { factura_id: 'f0' }),
    );
    const { raiz } = await montar(<SubirInquilino />, 'inquilino');
    await espera();
    await ponerValor(raiz, 4_820_000);
    await escoger(raiz, 'ya-se-pago', 'no');
    await tocar(raiz, 'guardar-recibo');
    expect(textosDe(raiz)).toContain('¿Es el mismo recibo?');
    await tocar(raiz, 'es-otro-recibo');
    const [una, dos] = servidor.hechas(SUBIR);
    expect(dos.cuerpo).toMatchObject({ confirmar_repetida: 'true' });
    expect(dos.encabezados).toEqual(una.encabezados);
    expect(textosDe(raiz)).toContain('El recibo quedó guardado');
  });

  it('sin respuesta conserva lo escrito y reintenta con la misma clave', async () => {
    servidor.cuando(SUBIR, new ErrorTimeout());
    const { raiz } = await montar(<SubirInquilino />, 'inquilino');
    await espera();
    await ponerValor(raiz, 4_820_000);
    await escoger(raiz, 'ya-se-pago', 'no');
    await tocar(raiz, 'guardar-recibo');
    await tocar(raiz, 'guardar-recibo');
    const [una, dos] = servidor.hechas(SUBIR);
    expect(una.encabezados?.['Idempotency-Key']).toBeTruthy();
    expect(dos.encabezados).toEqual(una.encabezados);
    expect(campoDe(raiz, 'Valor')?.props.value).toContain('48.200');
  });
});

describe('un recibo que ya está', () => {
  it('quien arrienda confirma lo que dijo la otra parte, con un toque', async () => {
    navegacion.reiniciar({ id: 'c1', servicio: 'LUZ', mes: '2026-10' });
    const PAGO = 'POST /facturas-servicio/f1/pago';
    servidor.cuando(PAGO, facturaEjemplo({ estado: 'PAGADO' }));
    const { raiz } = await montar(<ServicioArrendador />);
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Falta confirmar que se pagó', 'Lo dijo Julián, sin comprobante']),
    );
    await act(async () => {
      nodo(raiz, 'confirmar-f1').props.onPress();
      nodo(raiz, 'confirmar-f1').props.onPress();
    });
    await espera();
    expect(servidor.hechas(PAGO)).toHaveLength(1);
    expect(servidor.hechas(PAGO)[0].cuerpo).toEqual({});
  });

  it('quien vive ahí no confirma: agrega el comprobante', async () => {
    navegacion.reiniciar({ id: 'c1', servicio: 'LUZ', mes: '2026-10', facturaId: 'f1' });
    const detalle = await montar(<ServicioInquilino />, 'inquilino');
    await espera();
    expect(existe(detalle.raiz, 'confirmar-f1')).toBe(false);
    expect(existe(detalle.raiz, 'comprobante-f1')).toBe(true);
    await act(async () => detalle.raiz.unmount());
    const PAGO = `POST ${DE.inquilino}/facturas-servicio/f1/pago`;
    servidor.cuando(PAGO, facturaEjemplo({ estado: 'PAGADO', con_comprobante: true }));
    const { raiz } = await montar(<PagoInquilino />, 'inquilino');
    await espera();
    await tocar(raiz, 'guardar-pago-recibo');
    expect(textosDe(raiz)).toContain('Pon el comprobante del pago.');
    await ponerArchivo(raiz, 0, 'file:///pago.jpg');
    await tocar(raiz, 'guardar-pago-recibo');
    expect(servidor.hechas(PAGO)[0].cuerpo).toEqual({});
    expect(textosDe(raiz)).toContain('La luz ya está al día');
  });

  it('en lo que se reparte, quien vive ahí no anota ni anula nada', async () => {
    navegacion.reiniciar({ id: 'c1', servicio: 'AGUA', mes: '2026-10' });
    servidor.cuando(
      `GET ${DE.inquilino}/al-dia?mes=2026-10`,
      alDiaEjemplo({
        servicios: [
          servicioEjemplo({
            servicio: 'AGUA',
            modo: 'SE_REPARTE',
            estado: 'FALTA',
            valor_centavos: 2_000_000,
            facturas: [facturaEjemplo({ servicio: 'AGUA', compartida: true, subida_por: 'ARRENDADOR' })],
          }),
        ],
      }),
    );
    const { raiz } = await montar(<ServicioInquilino />, 'inquilino');
    await espera();
    expect(textosDe(raiz)).toContain('Llega un solo recibo y se reparte. Tu parte es $20.000.');
    expect(existe(raiz, 'ya-se-pago-f1')).toBe(false);
    expect(hayBoton(raiz, 'Anular este recibo')).toBe(false);
  });

  it('anular exige motivo, texto con «Otro motivo» y la casilla', async () => {
    navegacion.reiniciar({ id: 'c1', servicio: 'LUZ', mes: '2026-10', facturaId: 'f1' });
    const ANULAR = 'POST /facturas-servicio/f1/anular';
    servidor.cuando(ANULAR, facturaEjemplo({ anulada_en: '2026-10-02T15:00:00.000Z' }));
    const { raiz } = await montar(<AnularArrendador />);
    await espera();
    await act(async () => nodo(raiz, 'motivo-OTRO', 'onElegir').props.onElegir());
    await tocar(raiz, 'casilla-entiendo');
    await tocar(raiz, 'boton-decision');
    expect(textosDe(raiz)).toContain('Escribe por qué lo anulas.');
    await escribirEn(raiz, 'Cuenta algo más', 'Era de la casa de al lado');
    await tocar(raiz, 'boton-decision');
    expect(servidor.hechas(ANULAR)[0].cuerpo).toEqual({
      motivo: 'OTRO',
      mensaje: 'Era de la casa de al lado',
    });
    expect(navegacion.back).toHaveBeenCalledTimes(1);
  });

  it('la foto se reconoce por su dirección; sin saberlo se abre como archivo', () => {
    expect(tipoDeArchivo('https://x/f/foto.jpg?token=1')).toBe('IMAGEN');
    expect(tipoDeArchivo('https://x/f/foto.pdf?token=a.jpg')).toBe('PDF');
  });
});

it('en Pagos, lo que falta confirmar lleva a su servicio', async () => {
  const { raiz } = await montar(
    <ServiciosPorConfirmar
      servicios={{
        cantidad: 2,
        elementos: [
          {
            contrato_id: 'c1',
            unidad: 'Apto 202',
            inmueble: 'Carrera 15',
            factura_id: 'f1',
            servicio: 'LUZ',
            mes: '2026-10',
            valor_centavos: 4_820_000,
            pagada_en: '2026-10-01',
          },
        ],
      }}
    />,
  );
  expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Apto 202: la luz de octubre', 'Y 1 más.']));
  await tocar(raiz, 'confirmar-servicio-f1');
  expect(navegacion.push).toHaveBeenCalledWith({
    pathname: '/contrato/[id]/servicio',
    params: { id: 'c1', servicio: 'LUZ', mes: '2026-10' },
  });
});
