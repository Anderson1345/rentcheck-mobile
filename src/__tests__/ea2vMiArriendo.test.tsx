// EA2-V, «Mi arriendo»: lo que falló contra el servidor de verdad.
import { act } from 'react-test-renderer';

import QuienArrienda from '../../app/(inquilino)/mi-arriendo/[id]/quien-arrienda';
import { ErrorTimeout } from '../api/cliente';
import type { InvitacionAbierta } from '../api/invitaciones';
import { cuentasDesde } from '../existente/reglas';
import { datosDeInvitacion } from '../invitacion/reglas';
import { medioDe } from '../miArriendo/textos';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { invitacionEa2, miArriendoEa2, pagoPropioEa2 } from '../pruebas/datosEa2';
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

const RUTA = '/mi-arriendo/[id]/quien-arrienda';
const { abrir, tocar, textos, cerrar, nodo, espera } = caminos({ [RUTA]: ['inquilino', QuienArrienda] });
const MIO = 'GET /inquilino/mi-arriendo/r1';

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(ruta, respuesta);
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

describe('al tomar una invitación, el contrato no nace con deuda vieja', () => {
  const HOY = '2026-10-02';
  const abierta = (meses: string[]): InvitacionAbierta => ({
    id: 'i1',
    inquilino: 'Camila',
    lugar: 'Mi apartamento',
    vence_en: '2026-10-15T15:00:00.000Z',
    pagos: meses.map((mes) => ({
      id: mes,
      mes,
      valor_centavos: 95_000_000,
      fecha: `${mes}-05`,
      medio: 'EFECTIVO',
      desde_el_enlace: null,
    })),
    fotos: null,
    danos: null,
    para_llenar: {
      lugar_nombre: 'Mi apartamento',
      inquilino_nombre: 'Camila Torres',
      canon_centavos: 95_000_000,
      dia_pago: 5,
      cuentas_desde: '2024-01-01',
    },
  });

  it('las cuentas van desde el primer pago anotado, no desde que empezó a llevarlo', () => {
    const datos = datosDeInvitacion(abierta(['2026-09', '2026-08']));
    expect(datos.inicio).toBe('2024-01-01');
    expect(cuentasDesde(datos, HOY)).toBe('2026-08-01');
  });
  it('sin ningún pago anotado se empieza de cero', () => {
    expect(cuentasDesde(datosDeInvitacion(abierta([])), HOY)).toBe('2026-11-01');
  });
});

it('si dijo que sí y la respuesta se perdió, muestra el contrato y no que no hay nada por responder', async () => {
  const invitacion = invitacionEa2({ estado: 'TOMADA', tomada_en: '2026-10-02T10:00:00.000Z' });
  const deLaInvitacion = `/inquilino/mi-arriendo/r1/invitaciones/${invitacion.id}`;
  servidor
    .cuando(MIO, miArriendoEa2({ invitacion }))
    .cuando(`GET ${deLaInvitacion}`, {
      ...invitacion,
      propuesta: {
        arrendador_nombre: 'Elvira Mendoza',
        condiciones: {
          lugar: 'Apto 301', direccion: 'Calle 45', ciudad: 'Bogotá', inquilino_nombre: 'Camila Torres',
          inquilino_telefono: '3205550144', inquilino_cedula: null, canon_centavos: 95_000_000, dia_pago: 5,
          fecha_inicio: '2026-08-01', fecha_fin: '2027-07-31', acuerdo: 'DE_PALABRA', cuentas_desde: '2026-08-01',
          saldo_anterior_centavos: 0, deposito_centavos: 0,
        },
        pagos_aceptados: [], pagos_no_aceptados: [], meses: [], sin_pagar_centavos: 0, huella: 'h1',
      },
    })
    .cuando(`POST ${deLaInvitacion}/respuesta`, () => {
      const aceptada = invitacionEa2({ estado: 'ACEPTADA' });
      servidor
        .cuando(MIO, miArriendoEa2({
          estado: 'PASO_A_CONTRATO',
          contrato_id: 'c9',
          invitacion: aceptada,
          pagos: [pagoPropioEa2('x1', '2026-08', { pago_id: 'p1' }), pagoPropioEa2('x2', '2026-09')],
        }))
        .cuando(`GET ${deLaInvitacion}`, { ...aceptada, propuesta: null });
      return new ErrorTimeout();
    });
  const raiz = await abrir({ pathname: RUTA, params: { id: 'r1' } });
  await act(async () => nodo(raiz, 'casilla-entiendo', 'onCambiar').props.onCambiar(true));
  await tocar(raiz, 'boton-decision');
  await espera();
  expect(textos(raiz)).toContain('Ya tienes tu contrato');
  expect(textos(raiz)).toContain('El pago que marcó ya tiene recibo.');
  expect(textos(raiz)).not.toContain('No hay nada por responder');
});

it('después de decir que no era, lo dice', async () => {
  const invitacion = invitacionEa2({ estado: 'NO_ES' });
  servidor
    .cuando(MIO, miArriendoEa2({ invitacion }))
    .cuando(`GET /inquilino/mi-arriendo/r1/invitaciones/${invitacion.id}`, { ...invitacion, propuesta: null });
  expect(textos(await abrir({ pathname: RUTA, params: { id: 'r1' } }))).toContain('Dijiste que no era');
});

it('«Otro» medio se lee dentro de la frase', () => {
  expect(medioDe('OTRO')).toBe('otro medio');
  expect(medioDe('EFECTIVO')).toBe('en efectivo');
});
