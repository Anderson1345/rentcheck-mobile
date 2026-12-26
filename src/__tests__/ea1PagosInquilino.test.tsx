// EA1 A2: los pagos de quien vive ahí, de la pantalla al servidor (de mentira): efectivo, lo que le anotan y desacuerdos.
import { Linking } from 'react-native';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import MiPanel from '../../app/(inquilino)/(pestanas)/mi-panel';
import MisPagos from '../../app/(inquilino)/(pestanas)/pagos';
import ComoPagar from '../../app/(inquilino)/como-pagar';
import Enviado from '../../app/(inquilino)/enviado/[id]';
import Enviados from '../../app/(inquilino)/enviados';
import UnMes from '../../app/(inquilino)/mi-contrato/[id]/mes/[periodo]';
import ReciboInquilino from '../../app/(inquilino)/mi-contrato/[id]/recibo';
import ReportarPago from '../../app/(inquilino)/reportar-pago';
import { destinoDeAlerta } from '../alertas/destino';
import { ErrorApi, ErrorTimeout } from '../api/cliente';
import { MENSAJE_AUN_NO_DISPONIBLE } from '../api/errores';
import type { PagoRespuesta } from '../api/pagos';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { cuentaDelMes, desacuerdoEjemplo, pagoEjemplo } from '../pruebas/datosPagos';
import { navegacion } from '../pruebas/navegacion';
import {
  cambiar,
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
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};
const fallo = (status: number, codigo: string | null, mensaje: string) =>
  new ErrorApi({ status, codigo, mensaje });
const mes = (m: string, estado: string, aprobado = 0) => ({
  periodo: `2026-${m}-01T00:00:00.000Z`,
  fechaLimite: `2026-${m}-05T00:00:00.000Z`,
  canonVigenteCentavos: 100_000_000,
  estado,
  montoAprobadoCentavos: aprobado,
  referencia: 'REF-AAAAA-BBBBB',
});
const contrato = (extra: object = {}) => ({
  id: 'c1',
  estado: 'ACTIVO',
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2027-12-31T00:00:00.000Z',
  unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
  inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
  estado_pago: 'en_mora',
  ...extra,
});
const NADA = { cantidad: 0, elementos: [] };

function conMeses(...periodos: object[]) {
  servidor.cuando('GET /inquilino/contratos/c1/estado-cuenta', { estadoPago: 'en_mora', periodos });
}
function conPagos(...pagos: PagoRespuesta[]) {
  servidor.cuando('GET /pagos/mios?contratoId=c1', () => pagos);
}

let abrir: jest.SpyInstance;
beforeEach(() => {
  fijarReloj();
  abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  servidor.reiniciar();
  navegacion.reiniciar({ contratoId: 'c1', periodo: '2026-10-01' });
  servidor
    .cuando('GET /auth/capacidades', { ia: { activa: true } })
    .cuando('GET /inquilino/contratos', [contrato()])
    .cuando('GET /inquilino/contratos/c1/recibos', [])
    .cuando('GET /inquilino/contratos/c1', {
      fecha_inicio: '2026-01-01T00:00:00.000Z',
      contratoId: 'c1',
      estado: 'ACTIVO',
      datos_recaudo: null,
      arrendador: { nombre: 'Marta Ríos', telefono: '3109876543', llave_breb: '3109876543' },
    })
    .cuando('GET /inquilino/contratos/c1/panel', {
      contrato_id: 'c1',
      estado: 'ACTIVO',
      fecha_fin: '2027-12-31T00:00:00.000Z',
      dias_restantes: 400,
      canon_vigente_centavos: 100_000_000,
      estado_pago: 'en_mora',
      proximo_periodo: null,
      periodos_vencidos: { cantidad: 0, total_pendiente_centavos: 0, periodos: [] },
    });
  conMeses(mes('09', 'PAGADO', 100_000_000), mes('10', 'VENCIDO'), mes('11', 'PENDIENTE'));
  conPagos();
});
afterEach(() => {
  abrir.mockRestore();
  restaurarReloj();
});

const montar = async (pantalla: React.ReactElement) => {
  const r = await renderizarPantalla(
    <ContratoSeleccionadoProvider>{pantalla}</ContratoSeleccionadoProvider>,
    sesion,
  );
  await espera();
  return r;
};
const espera = (ms = 10) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  await act(async () => {
    raiz.root
      .findAll((n) => n.props.testID === testID && typeof n.props.onPress === 'function')[0]
      .props.onPress();
  });
  await espera();
};
const existe = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID).length > 0;
const todo = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');
/** Lo que se oye de la ventana de un mes en Mis pagos. */
const ventana = (raiz: ReactTestRenderer, mes: string) =>
  raiz.root.findAll((n) => n.props.testID === `mes-${mes}` && n.props.accessibilityLabel)[0].props
    .accessibilityLabel as string;
const abrirMes = async (periodo: string) => {
  navegacion.reiniciar({ id: 'c1', periodo });
  const delMes = await montar(<UnMes />);
  // El contrato, sus cuentas y lo enviado se piden uno después de otro.
  await espera(60);
  return delMes;
};
const SE_VE_PAGADO = /está pagado|quedó pagado|Aprobado|Aprobaron/;

describe('Pagar en efectivo', () => {
  it('Cómo pagar abre en transferencia; en efectivo, los tres pasos y «Ya se la entregué»', async () => {
    const { raiz } = await montar(<ComoPagar />);
    expect(todo(raiz)).toContain('1. Transfiere desde tu banco');
    expect(hayBoton(raiz, 'Ya pagué')).toBe(true);
    await tocar(raiz, 'como-EFECTIVO');
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        '1. Entrégale la plata a Marta',
        '2. Anótalo aquí el mismo día',
        '3. Marta dice que sí la recibió',
      ]),
    );
    expect(todo(raiz)).not.toContain('Copiar la llave');
    await pulsar(raiz, 'Ya se la entregué');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/reportar-pago',
      params: { contratoId: 'c1', periodo: '2026-10-01', medio: 'EFECTIVO' },
    });
  });

  describe('el formulario', () => {
    beforeEach(() =>
      navegacion.reiniciar({ contratoId: 'c1', periodo: '2026-10-01', medio: 'EFECTIVO' }),
    );
    const RUTA = 'POST /pagos';

    it('sin foto y sin IA: a quién se la dio, cuándo y cuánto; queda «Falta que Marta confirme»', async () => {
      servidor.cuando(RUTA, pagoEjemplo('p9'));
      const { raiz } = await montar(<ReportarPago />);
      expect(textosDe(raiz)).toEqual(
        expect.arrayContaining(['¿Cuánto le diste a Marta?', 'En efectivo']),
      );
      expect(todo(raiz)).not.toMatch(/\bIA\b/);
      // Lo que se va a enviar se ve antes, puesto.
      expect(respuestaDe(raiz, 'Es el pago de')).toBe('Octubre');
      expect(respuestaDe(raiz, 'Se lo diste')).toBe('Hoy');
      expect(respuestaDe(raiz, 'Lo recibió')).toBe('Marta');
      await cambiar(raiz, 'Se lo diste');
      await tocar(raiz, 'cuando-AYER');
      expect(respuestaDe(raiz, 'Se lo diste')).toBe('Ayer');
      await cambiar(raiz, 'Lo recibió');
      await tocar(raiz, 'a-quien-OTRA');
      await tocar(raiz, 'enviar-efectivo');
      expect(textosDe(raiz)).toContain('Escribe a quién se la diste.');
      expect(servidor.hechas(RUTA)).toHaveLength(0);
      await escribirEn(raiz, 'A quién se la diste', 'Pedro, el portero ');
      await tocar(raiz, 'enviar-efectivo');

      const [llamada] = servidor.hechas(RUTA);
      expect(llamada.archivo).toBeNull();
      expect(llamada.cuerpo).toEqual({
        contratoId: 'c1',
        monto_centavos: '100000000',
        fecha_reportada: '2026-10-01',
        periodo: '2026-10-01',
        medio: 'EFECTIVO',
        recibido_por: 'Pedro, el portero',
      });
      expect(llamada.encabezados?.['Idempotency-Key']).toMatch(/^[A-Za-z0-9_-]{32,64}$/);
      expect(servidor.hechas('POST /pagos/leer-comprobante')).toHaveLength(0);
      expect(textosDe(raiz)).toEqual(
        expect.arrayContaining(['Falta que Marta confirme', 'Todavía no cuenta como pagado']),
      );
      expect(todo(raiz)).not.toMatch(SE_VE_PAGADO);
    });

    it('un doble toque envía una vez; sin respuesta queda lo escrito y se reintenta con la misma clave', async () => {
      servidor.cuando(RUTA, new ErrorTimeout());
      const { raiz } = await montar(<ReportarPago />);
      await cambiar(raiz, 'Lo recibió');
      await tocar(raiz, 'a-quien-OTRA');
      await escribirEn(raiz, 'A quién se la diste', 'Pedro');
      const boton = raiz.root.findAll(
        (n) => n.props.testID === 'enviar-efectivo' && typeof n.props.onPress === 'function',
      )[0];
      await act(async () => {
        boton.props.onPress();
        boton.props.onPress();
      });
      await espera();
      expect(servidor.hechas(RUTA)).toHaveLength(1);
      await tocar(raiz, 'enviar-efectivo');
      const [una, otra] = servidor.hechas(RUTA);
      expect(otra.cuerpo).toEqual(una.cuerpo);
      expect(otra.encabezados).toEqual(una.encabezados);
      expect(una.cuerpo).toMatchObject({ recibido_por: 'Pedro' });
    });

    it('un servidor que todavía pide foto siempre: se dice qué hacer', async () => {
      servidor.cuando(RUTA, fallo(400, 'SOLICITUD_INVALIDA', 'El comprobante es obligatorio.'));
      const { raiz } = await montar(<ReportarPago />);
      await tocar(raiz, 'enviar-efectivo');
      expect(todo(raiz)).toContain('Por ahora hace falta una foto');
    });
  });

  it('por confirmar: recordárselo abre WhatsApp con un mensaje normal, sin enlaces', async () => {
    navegacion.reiniciar({ id: 'p1', contratoId: 'c1' });
    conPagos(pagoEjemplo('p1'));
    const { raiz } = await montar(<Enviado />);
    expect(existe(raiz, 'falta-que-confirme')).toBe(true);
    expect(existe(raiz, 'caja-comprobante')).toBe(false);
    await tocar(raiz, 'recordarselo');
    const url = abrir.mock.calls[0][0] as string;
    expect(url).toMatch(/^https:\/\/wa\.me\/573109876543\?text=/);
    const mensaje = decodeURIComponent(url.split('text=')[1]);
    expect(mensaje).toContain('el pago de octubre por $1.000.000 en efectivo');
    expect(mensaje).not.toMatch(/https?:/);
    await pulsar(raiz, 'Corregir lo que anoté');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/reportar-pago',
      params: { contratoId: 'c1', periodo: '2026-10-01', medio: 'EFECTIVO' },
    });
  });
});

describe('Un efectivo por confirmar no se ve como pagado', () => {
  beforeEach(() => conPagos(pagoEjemplo('p1')));

  it('en el inicio', async () => {
    const { raiz } = await montar(<MiPanel />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Falta que Marta confirme',
        'Octubre, $1.000.000 en efectivo. Todavía no cuenta como pagado.',
      ]),
    );
    expect(todo(raiz)).not.toMatch(SE_VE_PAGADO);
    await pulsar(raiz, 'Ver cómo va');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/enviado/[id]',
      params: { id: 'p1', contratoId: 'c1' },
    });
  });

  it('en Mis pagos y en lo enviado', async () => {
    const pagos = await montar(<MisPagos />);
    expect(textosDe(pagos.raiz)).toContain('Debes octubre');
    expect(ventana(pagos.raiz, '2026-10')).not.toContain('Pagado');
    const delMes = await abrirMes('2026-10');
    expect(textosDe(delMes.raiz)).toContain('En revisión');
    expect(todo(delMes.raiz)).not.toMatch(SE_VE_PAGADO);
    const enviados = await montar(<Enviados />);
    expect(textosDe(enviados.raiz)).toContain('En efectivo: falta que lo confirmen');
    expect(todo(enviados.raiz)).not.toMatch(SE_VE_PAGADO);
  });
});

describe('Te anotaron un pago', () => {
  const anotado = (extra: Partial<PagoRespuesta> = {}) =>
    pagoEjemplo('p1', {
      estado: 'APROBADO',
      situacion: 'CONFIRMADO',
      quien_anoto: 'ARRENDADOR',
      periodo_cuenta: cuentaDelMes('PAGADO'),
      ...extra,
    });
  const RUTA = 'POST /inquilino/pagos/p1/respuesta';
  const pendiente = {
    pago_id: 'p1',
    concepto: 'CANON',
    mes: '2026-09',
    monto_centavos: 100_000_000,
    medio: 'EFECTIVO',
    fecha_reportada: '2026-10-01T00:00:00.000Z',
  };
  beforeEach(() => navegacion.reiniciar({ id: 'p1', contratoId: 'c1' }));

  it('el inicio lo pone primero y el mes queda en una fila que todavía deja pagar', async () => {
    servidor.cuando('GET /inquilino/contratos', [
      contrato({
        pendientes: {
          pagos_anotados_sin_responder: { cantidad: 1, elementos: [pendiente] },
          desacuerdos_abiertos: {
            cantidad: 1,
            elementos: [
              { desacuerdo_id: 'd1', pago_id: 'p5', tipo: 'NO_LO_RECIBI', abierto_en: '2026-10-01T00:00:00.000Z' },
            ],
          },
          partes_por_dar: NADA,
        },
      }),
    ]);
    const { raiz } = await montar(<MiPanel />);
    const textos = textosDe(raiz);
    expect(textos).toEqual(
      expect.arrayContaining([
        'Marta anotó que pagaste septiembre',
        '$1.000.000 en efectivo. Di si está bien.',
        'No coinciden en un pago',
        'Debes octubre',
      ]),
    );
    expect(textos.indexOf('Marta anotó que pagaste septiembre')).toBeLessThan(
      textos.indexOf('Debes octubre'),
    );
    await pulsar(raiz, 'Responder');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/enviado/[id]',
      params: { id: 'p1', contratoId: 'c1' },
    });
    await tocar(raiz, 'fila-del-mes');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/como-pagar',
      params: { contratoId: 'c1', periodo: '2026-10-01' },
    });
  });

  it('el aviso lleva a ese pago; los demás avisos de pago siguen como antes', () => {
    const recurso = { tipo: 'PAGO' as const, id: 'p1', contrato_id: 'c1', periodo: null };
    expect(destinoDeAlerta(recurso, 'inquilino', 'PAGO_ANOTADO')).toEqual({
      pathname: '/enviado/[id]',
      params: { id: 'p1', contratoId: 'c1' },
    });
    expect(destinoDeAlerta(recurso, 'inquilino', 'PAGO_APROBADO')).toEqual({
      pathname: '/mi-contrato/[id]/estado-cuenta',
      params: { id: 'c1' },
    });
  });

  it('«Está bien» lo confirma', async () => {
    conPagos(anotado({ entregado_por: 'Rosa Pardo' }));
    servidor.cuando(RUTA, () => {
      const listo = anotado({ respuesta_inquilino: 'CONFIRMO', respondido_medio: 'APP' });
      conPagos(listo);
      return listo;
    });
    const { raiz } = await montar(<Enviado />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        '¿Le diste esto a Marta?',
        'Anotó que pagaste octubre en efectivo',
        'Octubre de 2026',
        'Rosa Pardo',
      ]),
    );
    await tocar(raiz, 'esta-bien');
    expect(servidor.hechas(RUTA)[0].cuerpo).toEqual({ respuesta: 'CONFIRMO' });
    expect(textosDe(raiz)).toContain('Listo, quedó confirmado');
  });

  it('«No fue así» pregunta qué pasó y deja las dos versiones', async () => {
    let pago = anotado();
    servidor
      .cuando('GET /pagos/mios?contratoId=c1', () => [pago])
      .cuando(RUTA, () => {
        pago = anotado({
          situacion: 'EN_DESACUERDO',
          respuesta_inquilino: 'NO_FUE_ASI',
          desacuerdo: desacuerdoEjemplo({ tipo: 'NO_LO_ENTREGUE', abierto_por: 'INQUILINO', versiones: [] }),
        });
        return pago;
      });
    const { raiz } = await montar(<Enviado />);
    await tocar(raiz, 'no-fue-asi');
    expect(servidor.hechas(RUTA)).toHaveLength(0);
    await escribirEn(raiz, 'Cuenta qué pasó (opcional)', ' Ese mes pagué por transferencia ');
    await tocar(raiz, 'confirmar-contar');
    expect(servidor.hechas(RUTA)[0].cuerpo).toEqual({
      respuesta: 'NO_FUE_ASI',
      texto: 'Ese mes pagué por transferencia',
    });
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['No coinciden en el pago de octubre', '«Recibí este pago»', '«No fue así»']),
    );
    expect(todo(raiz)).not.toMatch(SE_VE_PAGADO);
  });

  it('lo respondido desde un enlace no se dice como dicho en la app, y se puede corregir', async () => {
    conPagos(anotado({ respuesta_inquilino: 'CONFIRMO', respondido_medio: 'ENLACE' }));
    const { raiz } = await montar(<Enviado />);
    expect(textosDe(raiz)).toContain('Se respondió desde el enlace');
    expect(textosDe(raiz)).not.toContain('Dijiste que está bien');
    await pulsar(raiz, 'No fue así');
    expect(existe(raiz, 'confirmar-contar')).toBe(true);
  });

  it('un servidor que no tiene la ruta lo dice claro', async () => {
    conPagos(anotado());
    servidor.cuando(RUTA, fallo(404, 'NO_ENCONTRADO', 'Cannot POST /inquilino/pagos/p1/respuesta'));
    const { raiz } = await montar(<Enviado />);
    await tocar(raiz, 'esta-bien');
    expect(textosDe(raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
  });
});

describe('No coinciden', () => {
  beforeEach(() => navegacion.reiniciar({ id: 'p1', contratoId: 'c1' }));
  const RESOLVER = 'POST /inquilino/pagos/p1/desacuerdo/resolver';
  const enDesacuerdo = (tipo: 'NO_LO_RECIBI' | 'NO_LO_ENTREGUE' | 'NO_DEBIO_ANULARSE') =>
    pagoEjemplo('p1', {
      estado: { NO_LO_RECIBI: 'RECHAZADO', NO_LO_ENTREGUE: 'APROBADO', NO_DEBIO_ANULARSE: 'ANULADO' }[
        tipo
      ] as 'RECHAZADO',
      situacion: 'EN_DESACUERDO',
      quien_anoto: tipo === 'NO_LO_RECIBI' ? 'INQUILINO' : 'ARRENDADOR',
      periodo_cuenta: cuentaDelMes(tipo === 'NO_LO_ENTREGUE' ? 'PAGADO' : 'VENCIDO'),
      desacuerdo: desacuerdoEjemplo({ tipo }),
    });

  it.each([
    ['NO_LO_RECIBI', 'Me equivoqué', 'ME_EQUIVOQUE', 'Octubre sigue sin pagar mientras lo aclaran.'],
    ['NO_LO_ENTREGUE', 'Sí fue así', 'SI_FUE_ASI', 'El pago sigue contando mientras lo aclaran.'],
    ['NO_DEBIO_ANULARSE', 'Está bien', 'ESTA_BIEN', 'El pago sigue anulado mientras lo aclaran.'],
  ] as const)('%s: solo puede ceder con «%s»', async (tipo, titulo, resolucion, queda) => {
    conPagos(enDesacuerdo(tipo));
    servidor.cuando(RESOLVER, enDesacuerdo(tipo));
    const { raiz } = await montar(<Enviado />);
    expect(todo(raiz)).toContain(queda);
    expect(todo(raiz)).toContain('no decide quién tiene la razón');
    expect(textosDe(raiz)).toContain(titulo);
    await tocar(raiz, 'aclarar-ceder');
    expect(servidor.hechas(RESOLVER)).toHaveLength(0);
    await tocar(raiz, 'confirmar-aprobar');
    expect(servidor.hechas(RESOLVER)[0].cuerpo).toEqual({ resolucion });
  });

  it('agrega su prueba por su propia ruta', async () => {
    const ruta = 'POST /inquilino/pagos/p1/desacuerdo/versiones';
    conPagos(enDesacuerdo('NO_LO_RECIBI'));
    servidor.cuando(ruta, enDesacuerdo('NO_LO_RECIBI'));
    const { raiz } = await montar(<Enviado />);
    await pulsar(raiz, 'Agregar una prueba');
    await escribirEn(raiz, 'Cuenta qué pasó', 'Estaba mi hermana');
    await tocar(raiz, 'enviar-prueba');
    expect(servidor.hechas(ruta)[0].cuerpo).toEqual({ texto: 'Estaba mi hermana' });
  });

  it('el inicio y Mis pagos lo dicen, y se sigue pudiendo pagar', async () => {
    conPagos(enDesacuerdo('NO_LO_RECIBI'));
    const inicio = await montar(<MiPanel />);
    expect(textosDe(inicio.raiz)).toContain('No coinciden en el pago de octubre');
    expect(hayBoton(inicio.raiz, 'Pagar octubre')).toBe(true);

    // Un mes que cuenta como pagado, sin estar conforme.
    conMeses(mes('10', 'PAGADO', 100_000_000));
    conPagos(enDesacuerdo('NO_LO_ENTREGUE'));
    const otro = await montar(<MiPanel />);
    expect(textosDe(otro.raiz)).toContain('No coinciden en el pago de octubre');
    expect(todo(otro.raiz)).not.toMatch(SE_VE_PAGADO);
    const pagos = await montar(<MisPagos />);
    // EA2 B1: la palabra va debajo de la ventana, sin abrir el mes.
    expect(ventana(pagos.raiz, '2026-10')).toContain('No coinciden');
    const delMes = await abrirMes('2026-10');
    expect(textosDe(delMes.raiz)).toEqual(
      expect.arrayContaining(['No coinciden', 'No coinciden en un pago de octubre']),
    );
    expect(textosDe(delMes.raiz)).not.toContain('Pagado');
  });

  it('un pago anulado dice por qué y deja decir que no está de acuerdo', async () => {
    const ruta = 'POST /inquilino/pagos/p1/desacuerdo';
    let pago = pagoEjemplo('p1', {
      estado: 'ANULADO',
      situacion: 'ANULADO',
      motivo_anulacion: 'MES_EQUIVOCADO',
      anulado_en: '2026-10-02T15:00:00.000Z',
    });
    servidor
      .cuando('GET /pagos/mios?contratoId=c1', () => [pago])
      .cuando(ruta, () => (pago = enDesacuerdo('NO_DEBIO_ANULARSE')));
    const { raiz } = await montar(<Enviado />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Anularon tu pago de octubre', 'Era de otro mes']),
    );
    await tocar(raiz, 'no-estoy-de-acuerdo');
    await tocar(raiz, 'confirmar-contar');
    expect(servidor.hechas(ruta)[0].cuerpo).toEqual({});
    expect(textosDe(raiz)).toContain('No coinciden en el pago de octubre');
  });

  it('un estado, una situación o un tipo que la app no conoce no la tumban', async () => {
    conPagos({
      ...enDesacuerdo('NO_LO_RECIBI'),
      desacuerdo: desacuerdoEjemplo({ tipo: 'NUEVO' as 'NO_LO_RECIBI' }),
    });
    const uno = await montar(<Enviado />);
    expect(existe(uno.raiz, 'pago-en-desacuerdo')).toBe(true);
    expect(existe(uno.raiz, 'aclarar-ceder')).toBe(false);
    conPagos(pagoEjemplo('p1', { estado: 'OTRO' as 'PENDIENTE', situacion: 'OTRA' as 'ANULADO' }));
    const dos = await montar(<Enviado />);
    expect(textosDe(dos.raiz)).toContain('Tu pago de octubre');
  });
});

describe('El recibo', () => {
  beforeEach(() => navegacion.reiniciar({ id: 'c1', pagoId: 'p1' }));
  const recibo = (concepto: string) => ({
    pago_id: 'p1',
    concepto,
    periodo: '2026-10-01T00:00:00.000Z',
    monto_centavos: 100_000_000,
    recibo: null,
  });
  const documento = {
    numero: 12,
    etiqueta: 'Recibo n.º 12',
    emitido_en: '2026-10-02T15:00:00.000Z',
    hash_sha256: 'a'.repeat(64),
    url_firmada: 'https://b.test/r.pdf?token=SECRETO',
    url_verificacion: 'https://rentcheck.test/v/ABC',
  };

  it('dice cómo se pagó, quién la entregó y quién la recibió', async () => {
    conPagos(pagoEjemplo('p1', { estado: 'APROBADO', entregado_por: 'Rosa', recibido_por: 'Pedro' }));
    servidor
      .cuando('GET /inquilino/contratos/c1/recibos', [recibo('CANON')])
      .cuando('GET /inquilino/contratos/c1/pagos/p1/recibo', documento);
    const { raiz } = await montar(<ReciboInquilino />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Arriendo de octubre de 2026', 'Efectivo, el 1 de octubre de 2026', 'Rosa', 'Pedro']),
    );
  });

  it('un abono al saldo de antes no se dice como un mes', async () => {
    conPagos(pagoEjemplo('p1', { estado: 'APROBADO', concepto: 'SALDO_ANTERIOR' }));
    servidor
      .cuando('GET /inquilino/contratos/c1/recibos', [recibo('SALDO_ANTERIOR')])
      .cuando('GET /inquilino/contratos/c1/pagos/p1/recibo', documento);
    const { raiz } = await montar(<ReciboInquilino />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Recibo del saldo de antes', 'Abono al saldo de antes']),
    );
    expect(todo(raiz)).not.toContain('Arriendo de octubre');
  });

  it('el de un pago anulado ya no vale y lleva a ver qué pasó', async () => {
    conPagos(pagoEjemplo('p1', { estado: 'ANULADO' }));
    servidor.cuando(
      'GET /inquilino/contratos/c1/pagos/p1/recibo',
      fallo(409, 'PAGO_NO_APROBADO', 'No está aprobado'),
    );
    const { raiz } = await montar(<ReciboInquilino />);
    expect(textosDe(raiz)).toContain('Este recibo ya no vale');
    expect(hayBoton(raiz, 'Descargar o enviar')).toBe(false);
  });
});
