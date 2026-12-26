// EA2 B10: lo que se sale de lo normal. Nombres muy largos, valores de ocho cifras, muchos contratos, un arreglo que se
// abrió tres veces, listas vacías y un servidor de antes que no conoce las rutas nuevas.
import CobrarA from '../../app/(arrendador)/cobrar';
import Contratos from '../../app/(arrendador)/(pestanas)/contratos-arrendador';
import AcuerdoA from '../../app/(arrendador)/contrato/[id]/acuerdo';
import CartasA from '../../app/(arrendador)/contrato/[id]/cartas';
import CuentaA from '../../app/(arrendador)/contrato/[id]/estado-cuenta';
import OtrosA from '../../app/(arrendador)/contrato/[id]/otros-cobros';
import ProponerA from '../../app/(arrendador)/contrato/[id]/proponer-acuerdo';
import Invitaciones from '../../app/(arrendador)/invitaciones';
import ArregloA from '../../app/(arrendador)/mantenimiento/[id]';
import MePago from '../../app/(arrendador)/me-pago';
import Inicio from '../../app/(inquilino)/(pestanas)/mi-panel';
import Cuenta from '../../app/(inquilino)/(pestanas)/mas';
import MisPagos from '../../app/(inquilino)/(pestanas)/pagos';
import OtrosI from '../../app/(inquilino)/mi-contrato/[id]/otros-cobros';
import Anotados from '../../app/(inquilino)/mi-contrato/[id]/pagos-anotados';
import MisArriendos from '../../app/(inquilino)/mis-arriendos';
import ArregloI from '../../app/(inquilino)/solicitud/[id]';
import type { ContratoResumen } from '../api/contratos';
import { caminos } from '../pruebas/caminos';
import { cuentaEjemplo, RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import {
  acuerdoEa2,
  arregloEa2,
  arregloInquilinoEa2,
  cuentaEa2,
  cuotaEa2,
  deudaEa2,
  fallo,
  mesEa2,
  otroCobroEa2,
  previaEa2,
} from '../pruebas/datosEa2';
import { morosoEjemplo, panelEjemplo } from '../pruebas/datosPanel';
import { contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { hayBoton } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { type Llamada, servidor } from '../pruebas/servidor';

jest.mock('expo-router', () => jest.requireActual('../pruebas/navegacion').routerFalso);
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: jest.requireActual('../pruebas/servidor').servidor.api,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.setTimeout(30_000);

const { abrir, tocar, textos, cerrar, espera } = caminos({
  '/cobrar': ['arrendador', CobrarA],
  '/contratos-arrendador': ['arrendador', Contratos],
  '/contrato/[id]/acuerdo': ['arrendador', AcuerdoA],
  '/contrato/[id]/cartas': ['arrendador', CartasA],
  '/contrato/[id]/estado-cuenta': ['arrendador', CuentaA],
  '/contrato/[id]/otros-cobros': ['arrendador', OtrosA],
  '/contrato/[id]/proponer-acuerdo': ['arrendador', ProponerA],
  '/invitaciones': ['arrendador', Invitaciones],
  '/mantenimiento/[id]': ['arrendador', ArregloA],
  '/me-pago': ['arrendador', MePago],
  '/mi-panel': ['inquilino', Inicio],
  '/mas': ['inquilino', Cuenta],
  '/pagos': ['inquilino', MisPagos],
  '/mi-contrato/[id]/otros-cobros': ['inquilino', OtrosI],
  '/mi-contrato/[id]/pagos-anotados': ['inquilino', Anotados],
  '/mis-arriendos': ['inquilino', MisArriendos],
  '/solicitud/[id]': ['inquilino', ArregloI],
});
const de = (pathname: string, id = 'c1') => ({ pathname, params: { id } });
const quieto = async () => {
  await espera(450);
  await espera();
};

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [ruta, r] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(ruta, r);
  servidor
    .cuando('GET /contratos/c1', contratoDeServicios.arrendador)
    .cuando('GET /inquilino/contratos/c1', contratoDeServicios.inquilino);
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

it('un nombre larguísimo y ocho cifras se dicen completos, sin sumar en la app', async () => {
  const VALOR = 9_876_543_200;
  const nombre = 'Maximilianobartolomé Villavicencio Santamaría';
  servidor
    .cuando('GET /contratos/c1', { ...contratoDeServicios.arrendador, inquilino: { id: 'q1', nombre } })
    .cuando(
      'GET /contratos/c1/estado-cuenta',
      cuentaEa2({ otros_cobros: [otroCobroEa2({ total: VALOR, pendiente: VALOR, titulo: 'a'.repeat(80) })] }),
    )
    .cuando('GET /contratos/c1/acuerdos', {
      se_puede_cubrir: [deudaEa2('2026-09', { valor_centavos: VALOR })],
      acuerdos: [],
    })
    .cuando('POST /contratos/c1/acuerdos/vista-previa', (l: Llamada) =>
      previaEa2(l.cuerpo as Parameters<typeof previaEa2>[0], VALOR),
    );
  let raiz = await abrir(de('/contrato/[id]/proponer-acuerdo'));
  await quieto();
  expect(textos(raiz)).toContain('Maximilianobartolomé pagaría 3 cuotas de');
  expect(textos(raiz)).toContain('Son $98.765.432 en total');
  raiz = await abrir(de('/contrato/[id]/otros-cobros'));
  expect(textos(raiz)).toContain('Faltan $98.765.432');
  // El título de un arreglo no llena la pantalla.
  expect(textos(raiz)).not.toContain('a'.repeat(50));
});

it('con treinta contratos salen todos para escoger, y cada uno lleva al suyo', async () => {
  const uno = (RUTAS_DE_EJEMPLO['GET /contratos'] as ContratoResumen[])[0];
  const treinta = Array.from({ length: 30 }, (_, i) => ({
    ...uno,
    id: `k${i}`,
    unidad: { ...uno.unidad, id: `u${i}`, nombre: `Apto ${100 + i}` },
    inquilino: { ...uno.inquilino, nombre: `Persona${i} Pérez` },
  }));
  servidor.cuando('GET /contratos', treinta);
  // Entran por partes, sin tocar nada.
  const esperaATodos = async () => {
    for (let tanda = 0; tanda < 3; tanda += 1) await espera(50);
  };
  let raiz = await abrir('/me-pago');
  await esperaATodos();
  for (const i of [0, 15, 29]) expect(textos(raiz)).toContain(`Persona${i}`);
  raiz = await abrir('/contratos-arrendador');
  await esperaATodos();
  expect(textos(raiz)).toContain('Persona29 Pérez');
});

it('Cobrar con treinta que deben dice a quién sigue, y no se ofrece un acuerdo si el servidor no contesta', async () => {
  servidor
    .cuando(
      'GET /arrendadores/panel',
      panelEjemplo({
        mora: { contratos: 30, periodos: 30, total_centavos: 3_000_000_000 },
        morosos: Array.from({ length: 30 }, (_, i) => morosoEjemplo({ contrato_id: `c${i + 1}` })),
      }),
    )
    .cuando('GET /contratos/c1/acuerdos', fallo('ERROR', undefined, 500))
    .cuando('GET /contratos/c1/avisos-cobro', fallo('NO', undefined, 404));
  const raiz = await abrir({ pathname: '/cobrar', params: { contratoId: 'c1' } });
  expect(hayBoton(raiz, 'Enviar por WhatsApp')).toBe(true);
  expect(textos(raiz)).not.toContain('Proponerle un acuerdo');
});

it('un arreglo que se abrió tres veces lo dice en los dos roles, sin culpar a nadie', async () => {
  const tres = { estado: 'RESUELTO', resuelta_en: '2026-10-01T15:00:00.000Z', veces_reabierta: 3 } as const;
  servidor
    .cuando('GET /solicitudes-mantenimiento/s1', arregloEa2(tres))
    .cuando('GET /inquilino/solicitudes/s1', arregloInquilinoEa2(tres));
  for (const ruta of ['/mantenimiento/[id]', '/solicitud/[id]']) {
    const texto = textos(await abrir(de(ruta, 's1')));
    expect(texto).toContain('Se volvió a abrir 3 veces');
    expect(texto).not.toMatch(/culpa|responsable/i);
  }
});

it('un acuerdo de veinticuatro cuotas, todas vencidas menos la última, dice cuál toca', async () => {
  const cuotas = Array.from({ length: 24 }, (_, i) =>
    cuotaEa2(i + 1, i < 23 ? 'VENCIDO' : 'PENDIENTE', `${2024 + Math.floor((i + 10) / 12)}-${String(((i + 10) % 12) + 1).padStart(2, '0')}-05`),
  );
  servidor
    .cuando('GET /contratos/c1/acuerdos', {
      se_puede_cubrir: [],
      acuerdos: [
        acuerdoEa2({ estado: 'VIGENTE', aceptado_en: '2024-11-01T15:00:00.000Z', cuotas, cuota_que_toca: 'q1', con_cuota_vencida: true }),
      ],
    })
    .cuando('GET /contratos/c1/acuerdos/a1/documento', fallo('NO', undefined, 404));
  const texto = textos(await abrir(de('/contrato/[id]/acuerdo')));
  expect(texto).toContain('Pagó 0 de 24 cuotas');
  expect(texto).toContain('Anotar la cuota 1');
});

describe('listas vacías', () => {
  it.each([
    ['/contrato/[id]/otros-cobros', 'No hay cobros aparte'],
    ['/mi-contrato/[id]/otros-cobros', 'No hay cobros aparte'],
    ['/contrato/[id]/acuerdo', 'No hay un acuerdo de pago'],
    ['/contrato/[id]/proponer-acuerdo', 'No hay nada para dividir en cuotas'],
    ['/contrato/[id]/cartas', 'Guarda aquí la foto o el PDF'],
    ['/invitaciones', 'No has tomado ninguna'],
    ['/mi-contrato/[id]/pagos-anotados', 'No hay pagos por responder'],
    ['/mis-arriendos', 'Lleva tu arriendo tú'],
  ])('%s', async (ruta, esperado) => {
    servidor
      .cuando('GET /contratos/c1/estado-cuenta', cuentaEa2())
      .cuando('GET /inquilino/contratos/c1/estado-cuenta', cuentaEa2())
      .cuando('GET /contratos/c1/acuerdos', { se_puede_cubrir: [], acuerdos: [] })
      .cuando('GET /inquilino/contratos/c1/acuerdos', { se_puede_cubrir: [], acuerdos: [] })
      .cuando('GET /contratos/c1/soportes', { soportes: [], maximo: 50 })
      .cuando('GET /invitaciones-arriendo', [])
      .cuando('GET /inquilino/mi-arriendo', []);
    expect(textos(await abrir(de(ruta)))).toContain(esperado);
  });
});

describe('un servidor de antes, sin nada de la etapa 4', () => {
  beforeEach(() => {
    const no = fallo('NO_ENCONTRADO', undefined, 404);
    servidor
      .cuando('GET /contratos/c1/acuerdos', no)
      .cuando('GET /inquilino/contratos/c1/acuerdos', no)
      .cuando('GET /contratos/c1/avisos-cobro', no)
      .cuando('GET /inquilino/mi-arriendo', no)
      .cuando('GET /contratos/c1/estado-cuenta', cuentaEjemplo)
      .cuando('GET /inquilino/contratos/c1/estado-cuenta', cuentaEjemplo);
  });

  it.each([
    ['la cuenta de quien arrienda', de('/contrato/[id]/estado-cuenta')],
    ['Mis pagos', '/pagos'],
    ['el Inicio de quien vive ahí', '/mi-panel'],
    ['anotar un pago', { pathname: '/me-pago', params: { contratoId: 'c1' } }],
  ])('%s se ve como siempre y no ofrece lo nuevo', async (_, ruta) => {
    const raiz = await abrir(ruta);
    await espera();
    const texto = textos(raiz);
    expect(texto).not.toMatch(/acuerdo|Otros cobros|undefined|NaN/i);
    expect(hayBoton(raiz, 'Probar otra vez')).toBe(false);
    expect(texto.length).toBeGreaterThan(30);
  });

  it('sin contrato, el Inicio deja entrar con el código', async () => {
    servidor.cuando('GET /inquilino/contratos', []);
    expect(textos(await abrir('/mi-panel'))).toContain('Agregar contrato con código');
  });
});

it('la Cuenta: sin contrato ofrece el código y llevarlo; con contrato, lo de siempre. Nunca más de cuatro puertas', async () => {
  servidor.cuando('GET /inquilino/contratos', []).cuando('GET /inquilino/mi-arriendo', []);
  let raiz = await abrir('/mas');
  await espera();
  expect(textos(raiz)).toContain('Tengo un código | Llevar mi arriendo | Mi perfil | Mis datos | Avisos');
  await tocar(raiz, 'avisos');
  expect(navegacion.push).toHaveBeenLastCalledWith('/mis-avisos');
  servidor.cuando('GET /inquilino/contratos', RUTAS_DE_EJEMPLO['GET /inquilino/contratos']);
  raiz = await abrir('/mas');
  await espera();
  expect(textos(raiz)).toContain('Mi perfil | Mis contratos | Avisos | Mis datos | Lo que llevas tú');
});

it('un mes en mora de ocho cifras muestra lo que falta, no lo que vale', async () => {
  servidor
    .cuando('GET /inquilino/contratos/c1/acuerdos', { se_puede_cubrir: [], acuerdos: [] })
    .cuando('GET /inquilino/mi-arriendo', [])
    .cuando(
      'GET /inquilino/contratos/c1/estado-cuenta',
      cuentaEa2({
        periodos: [
          mesEa2('2026-09', 'PARCIAL', {
            canonVigenteCentavos: 9_000_000_000,
            descuentoCentavos: 1_000_000_000,
            aPagarCentavos: 8_000_000_000,
            montoAprobadoCentavos: 2_000_000_000,
            en_mora: true,
          }),
        ],
      }),
    );
  const texto = textos(await abrir('/mi-panel'));
  expect(texto).toContain('Te falta una parte de septiembre');
  expect(texto).toContain('$60.000.000');
});
