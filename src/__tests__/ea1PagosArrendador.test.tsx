// EA1 A1: los pagos de quien arrienda, de la pantalla al servidor (de mentira): anotar, anular, efectivo y desacuerdos.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import PagosArrendador from '../../app/(arrendador)/(pestanas)/pagos-arrendador';
import MePago from '../../app/(arrendador)/me-pago';
import PagoDetalle from '../../app/(arrendador)/pago/[id]';
import AnularPago from '../../app/(arrendador)/pago/[id]/anular';
import ReciboDelPago from '../../app/(arrendador)/pago/[id]/recibo';
import PagosNoAprobados from '../../app/(arrendador)/pagos-no-aprobados';
import { ErrorApi, ErrorTimeout } from '../api/cliente';
import { MENSAJE_AUN_NO_DISPONIBLE } from '../api/errores';
import { crearToken } from '../pruebas/crearToken';
import { cuentaDelMes, desacuerdoEjemplo, pagoEjemplo } from '../pruebas/datosPagos';
import { panelEjemplo } from '../pruebas/datosPanel';
import { navegacion } from '../pruebas/navegacion';
import {
  cambiar,
  campoDe,
  escribirEn,
  hayBoton,
  pulsar,
  renderizarPantalla,
  respuestaDe,
  textosDe,
} from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { servidor } from '../pruebas/servidor';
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

const sesion: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};

const fallo = (status: number, codigo: string | null, mensaje: string, detalles?: unknown) =>
  new ErrorApi({ status, codigo, mensaje, detalles });

const mes = (m: string, estado: string, aprobado = 0) => ({
  periodo: `2026-${m}-01T00:00:00.000Z`,
  fechaLimite: `2026-${m}-05T00:00:00.000Z`,
  canonVigenteCentavos: 100_000_000,
  estado,
  montoAprobadoCentavos: aprobado,
});

const contrato = (extra: object = {}) => ({
  id: 'c1',
  estado: 'ACTIVO',
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2027-12-31T00:00:00.000Z',
  vinculado: true,
  unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
  inquilino: { id: 'i1', nombre: 'Camilo Pardo', telefono: '3001234567' },
  ...extra,
});

const NOTA_ANOTAR = 'POST /contratos/c1/pagos';

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  navegacion.reiniciar({});
  servidor
    .cuando('GET /contratos/c1', contrato())
    .cuando('GET /contratos/c1/estado-cuenta', {
      estadoPago: 'en_mora',
      periodos: [
        mes('07', 'PAGADO', 100_000_000),
        mes('08', 'PARCIAL', 40_000_000),
        mes('09', 'VENCIDO'),
        mes('10', 'PENDIENTE'),
      ],
      saldo_anterior: null,
    })
    .cuando('GET /pagos?estado=PENDIENTE', []);
});
afterEach(restaurarReloj);

const montar = (pantalla: React.ReactElement) => renderizarPantalla(pantalla, sesion);
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  await act(async () => {
    raiz.root.find((n) => n.props.testID === testID && typeof n.props.onPress === 'function').props.onPress();
  });
};
const espera = () => act(async () => void (await new Promise((r) => setTimeout(r, 10))));
const existe = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID).length > 0;

describe('Ya me pagó', () => {
  beforeEach(() => navegacion.reiniciar({ contratoId: 'c1' }));

  it('propone el mes más viejo sin pagar con lo que le falta, y anota en efectivo con quién entregó', async () => {
    servidor.cuando(
      NOTA_ANOTAR,
      pagoEjemplo('p9', {
        estado: 'APROBADO',
        periodo: '2026-08-01T00:00:00.000Z',
        monto_centavos: 60_000_000,
        periodo_cuenta: cuentaDelMes('PAGADO'),
      }),
    );
    const { raiz } = await montar(<MePago />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['¿Cuánto te dio Camilo?', 'Es el pago de', 'Agosto']),
    );
    expect(campoDe(raiz, '¿Cuánto te dio?')?.props.value).toBe('600.000');
    // Lo que se va a anotar se ve antes, puesto; cómo pagó no se supone.
    expect(respuestaDe(raiz, 'Es el pago de')).toBe('Agosto');
    expect(respuestaDe(raiz, 'Te lo dio')).toBe('Hoy');
    expect(respuestaDe(raiz, 'Te pagó')).toBeUndefined();
    // Lo que no es efectivo no pregunta quién entregó ni quién recibió.
    await tocar(raiz, 'medio-TRANSFERENCIA');
    expect(textosDe(raiz)).not.toContain('Te lo entregó');
    await cambiar(raiz, 'Te pagó');
    await tocar(raiz, 'medio-EFECTIVO');
    expect(respuestaDe(raiz, 'Te lo entregó')).toBe('Camilo');
    expect(respuestaDe(raiz, 'Lo recibió')).toBe('Yo');
    await cambiar(raiz, 'Te lo entregó');
    await tocar(raiz, 'entrego-OTRA');
    await pulsar(raiz, 'Anotar el pago');
    expect(servidor.hechas(NOTA_ANOTAR)).toHaveLength(0);
    expect(textosDe(raiz)).toContain('Escribe quién te la entregó.');
    await escribirEn(raiz, 'Quién la entregó', ' Rosa Pardo ');
    await cambiar(raiz, 'Te lo dio');
    await tocar(raiz, 'cuando-AYER');
    expect(respuestaDe(raiz, 'Te lo dio')).toBe('Ayer');
    await pulsar(raiz, 'Anotar el pago');

    const [llamada] = servidor.hechas(NOTA_ANOTAR);
    expect(llamada.cuerpo).toEqual({
      monto_centavos: 60_000_000,
      fecha: '2026-10-01',
      periodo: '2026-08-01',
      medio: 'EFECTIVO',
      entregado_por: 'Rosa Pardo',
    });
    expect(llamada.encabezados?.['Idempotency-Key']).toMatch(/^[A-Za-z0-9_-]{32,64}$/);
    expect(textosDe(raiz)).toContain('Agosto quedó pagado');
    await pulsar(raiz, 'Ver el recibo');
    expect(navegacion.replace).toHaveBeenLastCalledWith({
      pathname: '/pago/[id]/recibo',
      params: { id: 'p9' },
    });
    await pulsar(raiz, 'Enviarle el recibo');
    expect(navegacion.replace).toHaveBeenLastCalledWith({
      pathname: '/pago/[id]/recibo',
      params: { id: 'p9', enviar: '1' },
    });
  });

  it('sin decir cómo pagó no se envía', async () => {
    const { raiz } = await montar(<MePago />);
    await pulsar(raiz, 'Anotar el pago');
    expect(textosDe(raiz)).toContain('Escoge cómo te pagó.');
    expect(servidor.hechas(NOTA_ANOTAR)).toHaveLength(0);
  });

  it('un doble toque anota una sola vez', async () => {
    let responder: (pago: unknown) => void = () => undefined;
    servidor.cuando(NOTA_ANOTAR, () => new Promise((r) => (responder = r)));
    const { raiz } = await montar(<MePago />);
    await tocar(raiz, 'medio-EFECTIVO');
    const boton = raiz.root.find(
      (n) => n.props.testID === 'anotar' && typeof n.props.onPress === 'function',
    );
    await act(async () => {
      boton.props.onPress();
      boton.props.onPress();
    });
    expect(servidor.hechas(NOTA_ANOTAR)).toHaveLength(1);
    await act(async () => responder(pagoEjemplo('p9', { estado: 'APROBADO' })));
  });

  it('si falla el envío queda lo escrito, y reintentar lleva la misma clave', async () => {
    servidor.cuando(NOTA_ANOTAR, new ErrorTimeout());
    const { raiz } = await montar(<MePago />);
    await tocar(raiz, 'medio-EFECTIVO');
    await cambiar(raiz, 'Lo recibió');
    await tocar(raiz, 'recibio-OTRA');
    await escribirEn(raiz, 'Quién la recibió', 'Pedro');
    await pulsar(raiz, 'Anotar el pago');
    expect(raiz.root.find((n) => n.props.accessibilityLabel === 'Quién la recibió' && 'value' in n.props).props.value).toBe('Pedro');
    await pulsar(raiz, 'Anotar el pago');
    const [una, otra] = servidor.hechas(NOTA_ANOTAR);
    expect(otra.encabezados).toEqual(una.encabezados);
  });

  it('PAGO_POR_REVISAR lleva a ese pago', async () => {
    servidor.cuando(
      NOTA_ANOTAR,
      fallo(409, 'PAGO_POR_REVISAR', 'Ya hay uno.', { pago_id: 'p7' }),
    );
    const { raiz } = await montar(<MePago />);
    await tocar(raiz, 'medio-OTRO');
    await pulsar(raiz, 'Anotar el pago');
    expect(textosDe(raiz)).toContain('Ya hay un pago de agosto por revisar');
    await pulsar(raiz, 'Revisar ese pago');
    expect(navegacion.push).toHaveBeenCalledWith({ pathname: '/pago/[id]', params: { id: 'p7' } });
  });

  it('POSIBLE_PAGO_DUPLICADO muestra el que ya hay y solo con un sí manda confirmar_duplicado', async () => {
    servidor
      .cuando(NOTA_ANOTAR, ({ cuerpo }: { cuerpo?: unknown }) =>
        (cuerpo as { confirmar_duplicado?: boolean }).confirmar_duplicado
          ? pagoEjemplo('p9', { estado: 'APROBADO', periodo_cuenta: cuentaDelMes('PARCIAL') })
          : fallo(409, 'POSIBLE_PAGO_DUPLICADO', 'Ya hay uno.', { pago_id: 'p7' }),
      )
      .cuando(
        'GET /pagos/p7',
        pagoEjemplo('p7', { monto_centavos: 60_000_000, fecha_reportada: '2026-09-20T00:00:00.000Z' }),
      );
    const { raiz } = await montar(<MePago />);
    await tocar(raiz, 'medio-EFECTIVO');
    await pulsar(raiz, 'Anotar el pago');
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        '¿Es otro pago?',
        '$600.000 de octubre',
        'Pagado el 20 de septiembre de 2026',
      ]),
    );
    expect(servidor.hechas(NOTA_ANOTAR)[0].cuerpo).not.toHaveProperty('confirmar_duplicado');
    await pulsar(raiz, 'Sí, es otro pago');
    const hechas = servidor.hechas(NOTA_ANOTAR);
    expect(hechas).toHaveLength(2);
    expect(hechas[1].cuerpo).toMatchObject({ confirmar_duplicado: true });
    expect(hechas[1].encabezados).toEqual(hechas[0].encabezados);
    expect(textosDe(raiz)).toContain('Octubre tiene un abono');
  });

  it('con saldo de antes, es lo primero que se propone y no lleva mes', async () => {
    servidor
      .cuando('GET /contratos/c1/estado-cuenta', {
        estadoPago: 'en_mora',
        periodos: [mes('09', 'VENCIDO')],
        saldo_anterior: {
          inicial: 90_000_000,
          pagado: 20_000_000,
          pendiente: 70_000_000,
          en_desacuerdo: false,
        },
      })
      .cuando(NOTA_ANOTAR, pagoEjemplo('p9', { estado: 'APROBADO', concepto: 'SALDO_ANTERIOR' }));
    const { raiz } = await montar(<MePago />);
    expect(respuestaDe(raiz, 'Es el pago de')).toBe('Saldo de antes');
    expect(campoDe(raiz, '¿Cuánto te dio?')?.props.value).toBe('700.000');
    await tocar(raiz, 'medio-TRANSFERENCIA');
    await pulsar(raiz, 'Anotar el pago');
    expect(servidor.hechas(NOTA_ANOTAR)[0].cuerpo).toEqual({
      monto_centavos: 70_000_000,
      fecha: '2026-10-02',
      concepto: 'SALDO_ANTERIOR',
      medio: 'TRANSFERENCIA',
    });
  });

  it('un servidor que todavía no tiene la ruta lo dice claro y no borra nada', async () => {
    servidor.cuando(NOTA_ANOTAR, fallo(404, null, 'Cannot POST /contratos/c1/pagos'));
    const { raiz } = await montar(<MePago />);
    await tocar(raiz, 'medio-EFECTIVO');
    await pulsar(raiz, 'Anotar el pago');
    expect(textosDe(raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
    expect(respuestaDe(raiz, 'Te pagó')).toBe('En efectivo');
    expect(campoDe(raiz, '¿Cuánto te dio?')?.props.value).toBe('600.000');
  });

  it('desde Pagos, primero se escoge quién', async () => {
    navegacion.reiniciar({});
    servidor.cuando('GET /contratos', [
      contrato(),
      contrato({ id: 'c2', estado: 'CANCELADO', inquilino: { id: 'i2', nombre: 'Laura Díaz' } }),
    ]);
    const { raiz } = await montar(<MePago />);
    expect(textosDe(raiz)).toContain('¿Quién te pagó?');
    expect(textosDe(raiz)).not.toContain('Laura Díaz');
    await tocar(raiz, 'cara-c1');
    await espera();
    expect(textosDe(raiz)).toContain('¿Cuánto te dio Camilo?');
  });
});

describe('Dice que te pagó en efectivo', () => {
  beforeEach(() => navegacion.reiniciar({ id: 'p1' }));

  it('sin foto no deja un hueco, y dice lo que anotó', async () => {
    servidor.cuando('GET /pagos/p1', pagoEjemplo('p1', { recibido_por: 'Pedro, el portero' }));
    const { raiz } = await montar(<PagoDetalle />);
    expect(existe(raiz, 'caja-comprobante')).toBe(false);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        '¿Los recibiste?',
        'Pedro, el portero',
        'No puso foto',
        'Cuenta la plata primero',
      ]),
    );
  });

  it('un pago con foto sigue como siempre', async () => {
    servidor.cuando(
      'GET /pagos/p1',
      pagoEjemplo('p1', {
        medio: 'TRANSFERENCIA',
        comprobante_url: 'https://b.test/x.png?token=SECRETO',
        comprobante_tipo: 'IMAGEN',
      }),
    );
    const { raiz } = await montar(<PagoDetalle />);
    expect(existe(raiz, 'caja-comprobante')).toBe(true);
    expect(hayBoton(raiz, 'Sí, ya me llegó')).toBe(true);
    expect(textosDe(raiz)).not.toContain('Cuenta la plata primero');
  });

  it('«No los he recibido» manda EFECTIVO_NO_RECIBIDO y se ven las dos versiones; nada dice pagado', async () => {
    let pago = pagoEjemplo('p1');
    servidor
      .cuando('GET /pagos/p1', () => pago)
      .cuando('PATCH /pagos/p1/rechazar', () => {
        pago = pagoEjemplo('p1', {
          estado: 'RECHAZADO',
          situacion: 'EN_DESACUERDO',
          motivo_rechazo: 'EFECTIVO_NO_RECIBIDO',
          desacuerdo: desacuerdoEjemplo(),
        });
        return pago;
      });
    const { raiz } = await montar(<PagoDetalle />);
    await pulsar(raiz, 'No los he recibido');
    await tocar(raiz, 'confirmar-rechazo');
    await espera();
    expect(servidor.hechas('PATCH /pagos/p1/rechazar')[0].cuerpo).toEqual({
      motivo: 'EFECTIVO_NO_RECIBIDO',
    });
    const textos = textosDe(raiz);
    expect(textos).toEqual(
      expect.arrayContaining([
        'No coinciden en el pago de octubre',
        'Camilo dice',
        '«Entregué la plata»',
        'Tú dices',
        '«No la he recibido»',
        'Ese día no estuve en el apartamento.',
        'Octubre sigue sin pagar mientras lo aclaran.',
      ]),
    );
    expect(textos.join(' ')).not.toMatch(/quedó pagado|Pago aprobado/);
  });
});

describe('No coinciden', () => {
  beforeEach(() => navegacion.reiniciar({ id: 'p1' }));
  const enDesacuerdo = (tipo: 'NO_LO_RECIBI' | 'NO_LO_ENTREGUE' | 'NO_DEBIO_ANULARSE') =>
    pagoEjemplo('p1', {
      estado: { NO_LO_RECIBI: 'RECHAZADO', NO_LO_ENTREGUE: 'APROBADO', NO_DEBIO_ANULARSE: 'ANULADO' }[
        tipo
      ] as 'RECHAZADO',
      situacion: 'EN_DESACUERDO',
      quien_anoto: tipo === 'NO_LO_RECIBI' ? 'INQUILINO' : 'ARRENDADOR',
      periodo_cuenta: cuentaDelMes(tipo === 'NO_LO_ENTREGUE' ? 'PAGADO' : 'VENCIDO'),
      desacuerdo: desacuerdoEjemplo({ tipo, versiones: [] }),
    });

  it('«Sí la recibí» lo cierra y sale el recibo', async () => {
    servidor
      .cuando('GET /pagos/p1', enDesacuerdo('NO_LO_RECIBI'))
      .cuando(
        'POST /pagos/p1/desacuerdo/resolver',
        pagoEjemplo('p1', { estado: 'APROBADO', periodo_cuenta: cuentaDelMes('PAGADO') }),
      );
    const { raiz } = await montar(<PagoDetalle />);
    await tocar(raiz, 'aclarar-si-la-recibi');
    await tocar(raiz, 'confirmar-aprobar');
    expect(servidor.hechas('POST /pagos/p1/desacuerdo/resolver')[0].cuerpo).toEqual({
      resolucion: 'SI_LO_RECIBI',
    });
    expect(textosDe(raiz)).toContain('Octubre quedó pagado');
  });

  it('quien arrienda solo puede ceder donde le toca', async () => {
    servidor.cuando('GET /pagos/p1', enDesacuerdo('NO_LO_ENTREGUE'));
    const { raiz } = await montar(<PagoDetalle />);
    expect(existe(raiz, 'aclarar-si-la-recibi')).toBe(false);
    expect(textosDe(raiz)).toContain('El pago sigue contando mientras lo aclaran.');
    // Un pago en desacuerdo nunca se ve como pagado y conforme.
    expect(textosDe(raiz).join(' ')).not.toMatch(/quedó pagado|Pago aprobado|está bien/);
    await tocar(raiz, 'aclarar-anular');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/pago/[id]/anular',
      params: { id: 'p1' },
    });
  });

  it('si no está de acuerdo con la anulación, se puede anotar otra vez', async () => {
    servidor.cuando('GET /pagos/p1', enDesacuerdo('NO_DEBIO_ANULARSE'));
    const { raiz } = await montar(<PagoDetalle />);
    expect(textosDe(raiz)).toContain('El pago sigue anulado mientras lo aclaran.');
    await tocar(raiz, 'aclarar-anotar');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/me-pago',
      params: { contratoId: 'c1', periodo: '2026-10-01' },
    });
  });

  it('agregar una prueba: vacía no se envía; si falla, queda lo escrito', async () => {
    const ruta = 'POST /pagos/p1/desacuerdo/versiones';
    servidor
      .cuando('GET /pagos/p1', enDesacuerdo('NO_LO_RECIBI'))
      .cuando(ruta, new ErrorTimeout());
    const { raiz } = await montar(<PagoDetalle />);
    await pulsar(raiz, 'Agregar una prueba');
    await tocar(raiz, 'enviar-prueba');
    expect(textosDe(raiz)).toContain('Escribe algo o pon una foto.');
    await escribirEn(raiz, 'Cuenta qué pasó', 'Estaba de viaje');
    await tocar(raiz, 'enviar-prueba');
    expect(servidor.hechas(ruta)[0]).toMatchObject({
      campo: 'foto',
      archivo: null,
      cuerpo: { texto: 'Estaba de viaje' },
    });
    expect(raiz.root.find((n) => n.props.accessibilityLabel === 'Cuenta qué pasó' && 'value' in n.props).props.value).toBe('Estaba de viaje');
  });

  it('un tipo de desacuerdo que la app no conoce no la tumba', async () => {
    servidor.cuando('GET /pagos/p1', {
      ...enDesacuerdo('NO_LO_RECIBI'),
      desacuerdo: desacuerdoEjemplo({ tipo: 'ALGO_NUEVO' as 'NO_LO_RECIBI' }),
    });
    const { raiz } = await montar(<PagoDetalle />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Tú dices', 'La cuenta no cambia mientras lo aclaran.']),
    );
  });
});

describe('Anular', () => {
  beforeEach(() => navegacion.reiniciar({ id: 'p1' }));
  const aprobado = pagoEjemplo('p1', {
    estado: 'APROBADO',
    situacion: 'CONFIRMADO',
    quien_anoto: 'ARRENDADOR',
    periodo_cuenta: cuentaDelMes('PAGADO'),
  });

  it('se llega desde el detalle; pide motivo y casilla, y dice cómo quedó', async () => {
    servidor.cuando('GET /pagos/p1', aprobado);
    const detalle = await montar(<PagoDetalle />);
    await pulsar(detalle.raiz, 'Anular este pago');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/pago/[id]/anular',
      params: { id: 'p1' },
    });

    servidor.cuando(
      'POST /pagos/p1/anular',
      pagoEjemplo('p1', { estado: 'ANULADO', periodo_cuenta: cuentaDelMes('VENCIDO') }),
    );
    const { raiz } = await montar(<AnularPago />);
    const boton = () =>
      raiz.root.findAll((n) => n.props.testID === 'boton-decision' && 'deshabilitado' in n.props)[0];
    expect(boton().props.deshabilitado).toBe(true);
    await tocar(raiz, 'casilla-entiendo');
    await pulsar(raiz, 'Anular el pago');
    expect(textosDe(raiz)).toContain('Escoge por qué lo anulas.');
    const escoger = (titulo: string) =>
      act(async () =>
        raiz.root
          .find((n) => n.props.accessibilityLabel === titulo && typeof n.props.onPress === 'function')
          .props.onPress(),
      );
    await escoger('Otro motivo');
    await pulsar(raiz, 'Anular el pago');
    expect(textosDe(raiz)).toContain('Escribe por qué lo anulas.');
    expect(servidor.hechas('POST /pagos/p1/anular')).toHaveLength(0);
    await escoger('Me equivoqué de mes');
    await pulsar(raiz, 'Anular el pago');
    expect(servidor.hechas('POST /pagos/p1/anular')[0].cuerpo).toEqual({ motivo: 'MES_EQUIVOCADO' });
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'El pago quedó anulado',
        'Octubre vuelve a estar sin pagar y el recibo dice «Anulado». A Camilo le llega el aviso con el motivo.',
      ]),
    );
  });

  it('el recibo dice cómo, quién entregó y quién recibió; el anulado no pide número', async () => {
    servidor
      .cuando('GET /pagos/p1', { ...aprobado, entregado_por: 'Rosa Pardo' })
      .cuando('GET /pagos/p1/recibo', {
        numero: 12,
        etiqueta: 'Recibo n.º 12',
        emitido_en: '2026-10-02T15:00:00.000Z',
        hash_sha256: 'a'.repeat(64),
        url_firmada: 'https://b.test/r.pdf?token=SECRETO',
        url_verificacion: 'https://rentcheck.test/v/ABC',
      });
    const { raiz } = await montar(<ReciboDelPago />);
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Efectivo, el 1 de octubre de 2026',
        'Rosa Pardo',
        'Marta Ríos',
        'Lo anotaste tú',
        'Camilo todavía no ha dicho si está bien.',
      ]),
    );

    servidor.reiniciar();
    servidor.cuando(
      'GET /pagos/p1',
      pagoEjemplo('p1', { estado: 'ANULADO', anulado_en: '2026-10-02T15:00:00.000Z' }),
    );
    const anulado = await montar(<ReciboDelPago />);
    expect(textosDe(anulado.raiz)).toEqual(
      expect.arrayContaining(['Anulado', 'Este recibo ya no vale']),
    );
    expect(servidor.hechas('GET /pagos/p1/recibo')).toHaveLength(0);
    expect(hayBoton(anulado.raiz, 'Enviar o descargar')).toBe(false);
  });
});

describe('Las listas', () => {
  it('Pagos: el efectivo se dice, los desacuerdos llevan a su pago y se puede anotar uno', async () => {
    const panel = panelEjemplo();
    servidor
      .cuando('GET /pagos?estado=PENDIENTE', [pagoEjemplo('p1')])
      .cuando('GET /contratos', [])
      .cuando('GET /arrendadores/panel', {
        ...panel,
        ocupacion: { ...panel.ocupacion, ocupadas: 2 },
        pendientes: {
          ...panel.pendientes,
          desacuerdos_abiertos: {
            cantidad: 1,
            elementos: [
              {
                contrato_id: 'c1',
                unidad: 'Apto 302',
                inmueble: 'Calle 45 # 12-30',
                desacuerdo_id: 'd1',
                pago_id: 'p5',
                tipo: 'NO_LO_ENTREGUE',
                abierto_en: '2026-10-01T15:00:00.000Z',
              },
            ],
          },
        },
      });
    const { raiz } = await montar(<PagosArrendador />);
    expect(textosDe(raiz)).toContain('Tienes 1 pago por revisar');
    await pulsar(raiz, 'Apto 302: no coinciden en un pago');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/pago/[id]', params: { id: 'p5' } });
    await pulsar(raiz, 'Anotar un pago');
    expect(navegacion.push).toHaveBeenLastCalledWith('/me-pago');
  });

  it('Los que no aprobaste: también los anulados; si el servidor no los conoce, lo demás sigue', async () => {
    const rechazado = pagoEjemplo('p1', {
      estado: 'RECHAZADO',
      motivo_rechazo: 'EFECTIVO_NO_RECIBIDO',
      desacuerdo: desacuerdoEjemplo(),
    });
    servidor
      .cuando('GET /pagos?estado=RECHAZADO', [rechazado])
      .cuando('GET /pagos?estado=ANULADO', [
        pagoEjemplo('p2', { estado: 'ANULADO', motivo_anulacion: 'MES_EQUIVOCADO' }),
      ]);
    const con = await montar(<PagosNoAprobados />);
    expect(textosDe(con.raiz).join('\n')).toMatch(/Dijiste que no la recibiste\nNo coinciden/);
    expect(textosDe(con.raiz).join('\n')).toContain('Era de otro mes');

    servidor.cuando('GET /pagos?estado=ANULADO', fallo(400, 'VALIDACION', 'estado inválido'));
    const sin = await montar(<PagosNoAprobados />);
    expect(existe(sin.raiz, 'lista-rechazados')).toBe(true);
    expect(existe(sin.raiz, 'lista-anulados')).toBe(false);
  });
});
