// EA1 A9: el recibo que se reparte. La regla, la vista previa, quién dio, los reclamos y lo que ve quien vive ahí.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import Compartidos from '../../app/(arrendador)/inmueble/[id]/compartidos';
import Regla from '../../app/(arrendador)/inmueble/[id]/regla';
import SubirYRepartir from '../../app/(arrendador)/inmueble/[id]/repartir';
import Recibo from '../../app/(arrendador)/recibo-compartido/[id]/index';
import Parte from '../../app/(arrendador)/recibo-compartido/[id]/parte';
import Responder from '../../app/(arrendador)/recibo-compartido/[id]/reclamo';
import Repartir from '../../app/(arrendador)/recibo-compartido/[id]/repartir';
import MiParte from '../../app/(inquilino)/mi-contrato/[id]/parte';
import MisPartes from '../../app/(inquilino)/mi-contrato/[id]/partes';
import Reclamar from '../../app/(inquilino)/mi-contrato/[id]/reclamar';
import { destinoDeAlerta } from '../alertas/destino';
import { ErrorApi, ErrorTimeout } from '../api/cliente';
import { MENSAJE_AUN_NO_DISPONIBLE } from '../api/errores';
import { PorAtender } from '../componentes/v6/pagos/PorAtender';
import { partesPorDar } from '../inquilino/pendientes';
import { crearToken } from '../pruebas/crearToken';
import { contratoListaEjemplo } from '../pruebas/datosContratos';
import { inmuebleEjemplo, unidadEjemplo } from '../pruebas/datosInmuebles';
import {
  facturaCompartida,
  miParteEjemplo,
  parteEjemplo,
  previaEjemplo,
  reclamoEjemplo,
  repartoEjemplo,
} from '../pruebas/datosReparto';
import { contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { campoDe, escribirEn, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { servidor } from '../pruebas/servidor';
import { ajusteDe, aspectoParte, borradorDe, textosNoParticipan } from '../servicios/reparto';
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

// Caminos largos: con el PC ocupado, el primero pasa de los 5 s de siempre y arrastra a los demás.
jest.setTimeout(30_000);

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
/** Lo que tarda en pedirse otra cuenta después de cambiar algo. */
const reposar = async () => {
  await act(async () => void (await new Promise((r) => setTimeout(r, 450))));
  await espera();
};
const textos = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');
const sumarPersona = (raiz: ReactTestRenderer, nombre: string) =>
  act(async () =>
    raiz.root
      .findAll(
        (n) =>
          n.props.accessibilityLabel === `Más personas en ${nombre}` &&
          typeof n.props.onPress === 'function',
      )[0]
      .props.onPress(),
  );

const CONTRATOS = [
  contratoListaEjemplo({
    id: 'c1',
    unidad_id: 'u1',
    unidad: { id: 'u1', nombre: 'Apto 101', tipo: 'APARTAMENTO' },
    inquilino: { id: 'q1', nombre: 'Laura Gil' },
  }),
  contratoListaEjemplo({
    id: 'c2',
    unidad_id: 'u2',
    unidad: { id: 'u2', nombre: 'Apto 201', tipo: 'APARTAMENTO' },
    inquilino: { id: 'q2', nombre: 'Diana Paz' },
  }),
];
const REGLA = {
  id: 'g1',
  servicio: 'AGUA',
  version: 1,
  metodo: 'PERSONAS',
  desde: '2026-08',
  rige_hoy: true,
  participantes: [
    { unidad_id: 'u1', unidad: 'Apto 101', peso: 2 },
    { unidad_id: 'u2', unidad: 'Apto 201', peso: 3 },
  ],
};
const serviciosDe = (unidad: string, modo: string) => ({
  unidad_id: unidad,
  servicios: [
    { servicio: 'AGUA', actual: { modo, numero_cuenta: null, desde: '2026-08' }, proximos: [] },
  ],
});
const PREVIA = 'POST /facturas-servicio/r1/reparto/vista-previa';
const ENVIAR = 'POST /facturas-servicio/r1/reparto';
const DOS_PARTES = [
  parteEjemplo({ estado: 'RECIBIDA', entregado_centavos: 5_457_500, diferencia_centavos: 0 }),
  parteEjemplo({
    id: 'p2',
    contrato_id: 'c2',
    unidad: 'Apto 201',
    peso: 3,
    valor_centavos: 8_186_200,
    diferencia_centavos: 8_186_200,
    estado: 'EN_RECLAMO',
    reclamos: [reclamoEjemplo()],
  }),
];

beforeEach(() => {
  fijarReloj();
  jest.clearAllMocks();
  servidor.reiniciar();
  navegacion.reiniciar({ id: 'r1', inmuebleId: 'i1', mes: '2026-10' });
  servidor
    .cuando('GET /contratos', CONTRATOS)
    .cuando('GET /inmuebles/i1/reglas-reparto', [REGLA])
    .cuando('GET /inmuebles/i1/facturas-servicio?mes=2026-10', [facturaCompartida()])
    .cuando('GET /inmuebles/i1/facturas-servicio?mes=2026-09', [])
    .cuando('GET /facturas-servicio/r1/reparto', fallo(404, null, 'Reparto no encontrado.'))
    .cuando(PREVIA, previaEjemplo())
    .cuando('GET /inquilino/contratos/c1', contratoDeServicios.inquilino)
    .cuando('GET /inquilino/contratos/c1/reglas-reparto', [])
    .cuando('GET /inquilino/contratos/c1/partes', [miParteEjemplo()]);
});
afterEach(restaurarReloj);

describe('la regla', () => {
  beforeEach(() => {
    navegacion.reiniciar({ id: 'i1', servicio: 'AGUA' });
    servidor
      .cuando(
        'GET /inmuebles/i1',
        inmuebleEjemplo({
          unidades: [
            unidadEjemplo({ id: 'u1', nombre: 'Apto 101' }),
            unidadEjemplo({ id: 'u2', nombre: 'Apto 201' }),
            unidadEjemplo({ id: 'u3', nombre: 'Local' }),
          ],
        }),
      )
      .cuando('GET /inmuebles/i1/unidades/u1/servicios', serviciosDe('u1', 'SE_REPARTE'))
      .cuando('GET /inmuebles/i1/unidades/u2/servicios', serviciosDe('u2', 'SE_REPARTE'))
      .cuando('GET /inmuebles/i1/unidades/u3/servicios', serviciosDe('u3', 'QUIEN_VIVE_AHI'))
      .cuando('POST /inmuebles/i1/reglas-reparto', [REGLA]);
  });

  it('por personas: la cuenta es del servidor y un cambio vale desde el mes que viene', async () => {
    const { raiz } = await montar(<Regla />);
    // Son tres consultas seguidas: con el equipo ocupado no alcanzan a llegar en una sola espera.
    for (let i = 0; i < 25 && !existe(raiz, 'ver-ultimo-recibo'); i += 1) await espera();
    // La cuenta se pide y se ve solo si la persona la abre.
    expect(textos(raiz)).toContain('Ver cómo quedaría el último recibo');
    expect(servidor.hechas(PREVIA)).toHaveLength(0);
    await tocar(raiz, 'ver-ultimo-recibo');
    for (let i = 0; i < 25 && !textos(raiz).includes('$87.320'); i += 1) await espera();
    expect(textos(raiz)).toContain('Así quedaría el último recibo');
    expect(textos(raiz)).toContain('$87.320');
    // Desde cuándo vale se ve antes de guardar, con «Cambiar».
    expect(textos(raiz)).toContain('Vale desde | Noviembre de 2026');
    // El local no reparte el agua: no entra y lleva a donde se dice.
    expect(existe(raiz, 'personas-u3')).toBe(false);
    expect(existe(raiz, 'no-entra-u3')).toBe(true);
    await sumarPersona(raiz, 'Laura');
    await reposar();
    expect(servidor.hechas(PREVIA).at(-1)?.cuerpo).toEqual({
      metodo: 'PERSONAS',
      participantes: [
        { unidad_id: 'u1', peso: 3 },
        { unidad_id: 'u2', peso: 3 },
      ],
    });
    await tocar(raiz, 'guardar-regla');
    expect(servidor.hechas('POST /inmuebles/i1/reglas-reparto')[0].cuerpo).toEqual({
      servicio: 'AGUA',
      metodo: 'PERSONAS',
      participantes: [
        { unidad_id: 'u1', peso: 3 },
        { unidad_id: 'u2', peso: 3 },
      ],
      desde: '2026-11',
    });
    expect(navegacion.back).toHaveBeenCalledTimes(1);
  });

  it('por porcentaje: si no suman 100 lo dice y no envía', async () => {
    const { raiz } = await montar(<Regla />);
    await espera();
    await act(async () => nodo(raiz, 'metodo-PORCENTAJE', 'onElegir').props.onElegir());
    await escribirEn(raiz, 'Laura, Apto 101', '33,33');
    await escribirEn(raiz, 'Diana, Apto 201', '60');
    await tocar(raiz, 'guardar-regla');
    expect(textos(raiz)).toContain('Los porcentajes suman 93,33. Tienen que sumar 100.');
    expect(servidor.hechas('POST /inmuebles/i1/reglas-reparto')).toHaveLength(0);
    await escribirEn(raiz, 'Diana, Apto 201', '66,67');
    await tocar(raiz, 'guardar-regla');
    expect(servidor.hechas('POST /inmuebles/i1/reglas-reparto')[0].cuerpo).toMatchObject({
      participantes: [
        { unidad_id: 'u1', peso: 33.33 },
        { unidad_id: 'u2', peso: 66.67 },
      ],
    });
  });

  it('quien arrienda entra con su propio peso, y en partes iguales no se manda', () => {
    const borrador = borradorDe('PARTES_IGUALES', [{ id: 'u1', nombre: 'Apto 101' }], CONTRATOS, [
      { unidad_id: 'u1', peso: 1 },
      { unidad_id: null, peso: 1 },
    ]);
    expect(ajusteDe(borrador).ajuste).toEqual({
      metodo: 'PARTES_IGUALES',
      participantes: [{ unidad_id: 'u1' }, { unidad_id: null }],
    });
  });

  it('una unidad libre: por personas no cuenta, por porcentaje la paga quien arrienda', () => {
    const libre = { unidad: 'Apto 301', motivo: 'SIN_ARRIENDO' as const };
    expect(
      textosNoParticipan({ no_participan: [{ ...libre, la_asume_quien_arrienda: false }] }),
    ).toEqual(['Apto 301: ese mes sin arriendo. No cuenta.']);
    expect(
      textosNoParticipan({ no_participan: [{ ...libre, la_asume_quien_arrienda: true }] }),
    ).toEqual(['Apto 301: ese mes sin arriendo. Su parte la pagas tú.']);
  });

  it('la lista dice cómo se reparte cada servicio; un servidor viejo lo dice claro', async () => {
    const { raiz } = await montar(<Compartidos />);
    await espera();
    expect(textos(raiz)).toContain('El agua, para 2 unidades');
    expect(textos(raiz)).toContain('Falta decir cómo se reparte');
    await act(async () => raiz.unmount());
    servidor.cuando(
      'GET /inmuebles/i1/reglas-reparto',
      fallo(404, null, 'Cannot GET /inmuebles/i1/reglas-reparto'),
    );
    const vieja = await montar(<Compartidos />);
    await espera();
    expect(textosDe(vieja.raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
  });
});

describe('repartir', () => {
  it('guardar el recibo lleva a ver la cuenta: todavía no se le envía a nadie', async () => {
    navegacion.reiniciar({ id: 'i1', servicio: 'AGUA', mes: '2026-10' });
    servidor.cuando('POST /inmuebles/i1/facturas-servicio', facturaCompartida());
    const { raiz } = await montar(<SubirYRepartir />);
    await espera();
    await act(async () =>
      raiz.root
        .find((n) => n.props.etiqueta === 'Valor' && 'valorCentavos' in n.props)
        .props.onCambio(21_830_000),
    );
    await act(async () => nodo(raiz, 'ya-se-pago', 'onCambiar').props.onCambiar('no'));
    await tocar(raiz, 'guardar-recibo');
    expect(navegacion.replace).toHaveBeenCalledWith({
      pathname: '/recibo-compartido/[id]/repartir',
      params: { id: 'r1', inmuebleId: 'i1', servicio: 'AGUA', mes: '2026-10' },
    });
    expect(servidor.hechas(ENVIAR)).toHaveLength(0);
  });

  it('muestra la cuenta y la deuda de antes aparte, y envía la huella que se vio', async () => {
    servidor
      .cuando('GET /inmuebles/i1/facturas-servicio?mes=2026-10', [
        facturaCompartida({ deuda_anterior_centavos: 3_600_000 }),
      ])
      .cuando(ENVIAR, repartoEjemplo());
    const { raiz } = await montar(<Repartir />);
    // Primero llega el recibo y después la cuenta: con el equipo ocupado no alcanzan a llegar en una sola espera.
    for (let i = 0; i < 25 && !textos(raiz).includes('Enviar a los 2'); i += 1) await espera();
    expect(textos(raiz)).toContain('El recibo trae $36.000 de antes');
    expect(textos(raiz)).toContain('Laura');
    expect(textos(raiz)).toContain('$130.980');
    expect(textos(raiz)).toContain('Enviar a los 2');
    await act(async () => {
      nodo(raiz, 'enviar-reparto').props.onPress();
      nodo(raiz, 'enviar-reparto').props.onPress();
    });
    await espera();
    expect(servidor.hechas(ENVIAR)).toHaveLength(1);
    expect(servidor.hechas(ENVIAR)[0].cuerpo).toEqual({ huella: 'h1' });
    expect(navegacion.replace).toHaveBeenCalledWith({
      pathname: '/recibo-compartido/[id]',
      params: { id: 'r1', inmuebleId: 'i1', mes: '2026-10' },
    });
  });

  it('REPARTO_CAMBIO vuelve a mostrar la cuenta y solo entonces deja enviar', async () => {
    servidor.cuando(ENVIAR, (l: { cuerpo: { huella: string } }) =>
      l.cuerpo.huella === 'h2' ? repartoEjemplo() : fallo(409, 'REPARTO_CAMBIO'),
    );
    const { raiz } = await montar(<Repartir />);
    await espera();
    servidor.cuando(PREVIA, previaEjemplo({ huella: 'h2', valor_centavos: 30_000_000 }));
    await tocar(raiz, 'enviar-reparto');
    expect(textos(raiz)).toContain('Míralo otra vez');
    expect(textos(raiz)).toContain('$300.000');
    expect(navegacion.replace).not.toHaveBeenCalled();
    await tocar(raiz, 'enviar-reparto');
    expect(servidor.hechas(ENVIAR).map((l) => l.cuerpo)).toEqual([
      { huella: 'h1' },
      { huella: 'h2' },
    ]);
    expect(navegacion.replace).toHaveBeenCalledTimes(1);
  });

  it('con un cambio a medio calcular no se puede enviar la cuenta anterior', async () => {
    const { raiz } = await montar(<Repartir />);
    await espera();
    await act(async () =>
      raiz.root
        .findAll(
          (n) =>
            n.props.titulo === 'Cambiar algo solo en este recibo' &&
            typeof n.props.onPress === 'function',
        )[0]
        .props.onPress(),
    );
    await reposar();
    await sumarPersona(raiz, 'Laura');
    expect(nodo(raiz, 'enviar-reparto').props.deshabilitado).toBe(true);
    await reposar();
    expect(nodo(raiz, 'enviar-reparto').props.deshabilitado).toBe(false);
    expect(servidor.hechas(PREVIA).at(-1)?.cuerpo).toEqual({
      metodo: 'PERSONAS',
      participantes: [
        { unidad_id: 'u1', peso: 3 },
        { unidad_id: 'u2', peso: 3 },
      ],
    });
  });
});

describe('cómo va', () => {
  beforeEach(() =>
    servidor.cuando('GET /facturas-servicio/r1/reparto', repartoEjemplo({ partes: DOS_PARTES })),
  );

  it('separa que te dieron de que se le pagó a la empresa, y un reclamo no cuenta como dado', async () => {
    const { raiz } = await montar(<Recibo />);
    await espera();
    expect(textos(raiz)).toContain('Te dieron 1 de 2');
    expect(textos(raiz)).toContain('Falta Diana');
    expect(textos(raiz)).toContain('Falta pagarle a la empresa');
    expect(textos(raiz)).toContain('Dice que algo no le cuadra. Apto 201');
    expect(existe(raiz, 'pagar-empresa')).toBe(true);
    await tocar(raiz, 'parte-c2');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/recibo-compartido/[id]/parte',
      params: { id: 'r1', inmuebleId: 'i1', mes: '2026-10', contratoId: 'c2' },
    });
  });

  it('sin repartir todavía, lo dice y lleva a repartirlo', async () => {
    servidor.cuando('GET /facturas-servicio/r1/reparto', fallo(404, null, 'Reparto no encontrado.'));
    const { raiz } = await montar(<Recibo />);
    await espera();
    expect(textos(raiz)).toContain('Falta repartirlo');
    expect(existe(raiz, 'pagar-empresa')).toBe(false);
    await tocar(raiz, 'repartir');
    expect(navegacion.push).toHaveBeenCalledTimes(1);
  });

  it('lo que alguien dice que dio se confirma o se niega', async () => {
    navegacion.reiniciar({ id: 'r1', contratoId: 'c1' });
    const dicha = parteEjemplo({ estado: 'DICE_QUE_DIO', dicha_en: '2026-10-01T15:00:00.000Z' });
    servidor
      .cuando('GET /facturas-servicio/r1/reparto', repartoEjemplo({ partes: [dicha] }))
      .cuando('POST /partes-factura/p1/no-recibida', repartoEjemplo())
      .cuando('POST /partes-factura/p1/recibida', new ErrorTimeout());
    const { raiz } = await montar(<Parte />);
    await espera();
    expect(textos(raiz)).toContain('Dice que ya te lo dio');
    expect(textos(raiz)).not.toContain('Ya te lo dio.');
    await tocar(raiz, 'si-me-la-dio');
    expect(existe(raiz, 'si-me-la-dio')).toBe(true);
    await tocar(raiz, 'no-me-llego');
    expect(servidor.hechas('POST /partes-factura/p1/no-recibida')).toHaveLength(1);
  });

  it('un estado que la app no conoce se ve neutro', () => {
    expect(
      aspectoParte(parteEjemplo({ estado: 'EN_ESTUDIO' as never }), 'suyo'),
    ).toEqual({ texto: 'Por verificar', tono: 'apoyo' });
  });
});

describe('responder un reclamo', () => {
  beforeEach(() => {
    navegacion.reiniciar({ id: 'r1', inmuebleId: 'i1', reclamoId: 'x1' });
    servidor.cuando('GET /facturas-servicio/r1/reparto', repartoEjemplo({ partes: DOS_PARTES }));
  });

  it('corregirlo manda el reparto nuevo con su huella; igual que antes no se envía', async () => {
    servidor
      .cuando(PREVIA, (l: { cuerpo: { participantes?: { peso: number }[] } }) => {
        const peso = l.cuerpo.participantes?.[0].peso ?? 2;
        return previaEjemplo({ cambia: peso !== 2, huella: `h-${peso}` });
      })
      .cuando('POST /reclamos-parte/x1/aceptar', repartoEjemplo());
    const { raiz } = await montar(<Responder />);
    await espera();
    expect(textos(raiz)).toContain('Diana: el número de personas');
    expect(textos(raiz)).toContain('Desde octubre somos dos.');
    await act(async () => nodo(raiz, 'respuesta', 'onCambiar').props.onCambiar('corregir'));
    await reposar();
    await tocar(raiz, 'corregir-reparto');
    expect(textos(raiz)).toContain('Queda igual que antes');
    await sumarPersona(raiz, 'Laura');
    await reposar();
    await tocar(raiz, 'corregir-reparto');
    expect(servidor.hechas('POST /reclamos-parte/x1/aceptar').map((l) => l.cuerpo)).toEqual([
      {
        metodo: 'PERSONAS',
        participantes: [
          { unidad_id: 'u1', peso: 3 },
          { unidad_id: 'u2', peso: 3 },
        ],
        huella: 'h-3',
      },
    ]);
  });

  it('dejarlo igual exige explicar por qué', async () => {
    servidor.cuando('POST /reclamos-parte/x1/rechazar', repartoEjemplo());
    const { raiz } = await montar(<Responder />);
    await espera();
    await act(async () => nodo(raiz, 'respuesta', 'onCambiar').props.onCambiar('igual'));
    await tocar(raiz, 'dejarlo-igual');
    expect(textos(raiz)).toContain('Cuéntale a Diana por qué queda igual.');
    await escribirEn(raiz, '¿Por qué queda igual?', 'El recibo es de septiembre');
    await tocar(raiz, 'dejarlo-igual');
    expect(servidor.hechas('POST /reclamos-parte/x1/rechazar')[0].cuerpo).toEqual({
      explicacion: 'El recibo es de septiembre',
    });
  });
});

describe('quien vive ahí', () => {
  beforeEach(() => navegacion.reiniciar({ id: 'c1', facturaId: 'r1' }));

  it('ve su parte y de dónde sale; de los demás, solo «Otra unidad» y su peso', async () => {
    const { raiz } = await montar(<MiParte />, 'inquilino');
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Te toca del agua, octubre de 2026',
        'Tú',
        '1 persona',
        'Otra unidad',
        '3 personas',
        'Rodrigo',
        '1 de 6 personas de $218.300 son $36.383.',
      ]),
    );
    // La tira de los demás no lleva ningún valor.
    const deLosDemas = raiz.root
      .findAll((n) => n.props.testID === 'tira' && typeof n.type === 'string')
      .map((n) => n.props.accessibilityLabel);
    expect(deLosDemas).toEqual(['Otra unidad, 3 personas', 'Rodrigo, 2 personas']);
    // Aunque el servidor mandara algo de más, no se muestra.
    expect(textos(raiz)).not.toMatch(/Laura|Diana|Apto [123]01/);
  });

  it('«Ya di mi parte» queda por confirmar, no como dada', async () => {
    const DADA = 'POST /inquilino/contratos/c1/partes/p1/dada';
    servidor.cuando(DADA, () => {
      const dicha = miParteEjemplo({ estado: 'DICE_QUE_DIO', dicha_en: '2026-10-02T15:00:00.000Z' });
      servidor.cuando('GET /inquilino/contratos/c1/partes', [dicha]);
      return dicha;
    });
    const { raiz } = await montar(<MiParte />, 'inquilino');
    await espera();
    await act(async () => nodo(raiz, 'medio-parte', 'onCambiar').props.onCambiar('EFECTIVO'));
    await tocar(raiz, 'ya-di-mi-parte');
    expect(servidor.hechas(DADA).map((l) => l.cuerpo)).toEqual([{ medio: 'EFECTIVO' }]);
    expect(textos(raiz)).toContain('Falta que lo confirme');
    expect(textos(raiz)).not.toContain('Ya la recibió');
    expect(existe(raiz, 'ya-di-mi-parte')).toBe(false);
  });

  it('reclamar: con «Otra cosa» hay que contar, y si falla no se pierde lo escrito', async () => {
    const RECLAMO = 'POST /inquilino/contratos/c1/partes/p1/reclamo';
    servidor.cuando(RECLAMO, new ErrorTimeout());
    const { raiz } = await montar(<Reclamar />, 'inquilino');
    await espera();
    await tocar(raiz, 'enviar-reclamo');
    expect(textos(raiz)).toContain('Escoge qué no te cuadra.');
    await act(async () => nodo(raiz, 'motivo-OTRO', 'onElegir').props.onElegir());
    await tocar(raiz, 'enviar-reclamo');
    expect(textos(raiz)).toContain('Cuenta qué pasa.');
    await escribirEn(raiz, 'Cuéntale', 'El medidor está dañado');
    await tocar(raiz, 'enviar-reclamo');
    expect(campoDe(raiz, 'Cuéntale')?.props.value).toBe('El medidor está dañado');
    servidor.cuando(RECLAMO, miParteEjemplo({ estado: 'EN_RECLAMO' }));
    await tocar(raiz, 'enviar-reclamo');
    expect(servidor.hechas(RECLAMO).at(-1)?.cuerpo).toEqual({
      motivo: 'OTRO',
      texto: 'El medidor está dañado',
    });
    expect(navegacion.back).toHaveBeenCalledTimes(1);
  });

  it('en reclamo o con el recibo anulado no se puede decir que se dio', async () => {
    servidor.cuando('GET /inquilino/contratos/c1/partes', [
      miParteEjemplo({ estado: 'EN_RECLAMO', reclamos: [reclamoEjemplo()] }),
    ]);
    const { raiz } = await montar(<MiParte />, 'inquilino');
    await espera();
    expect(textos(raiz)).toContain('Falta que te responda');
    expect(existe(raiz, 'ya-di-mi-parte')).toBe(false);
    expect(existe(raiz, 'algo-no-cuadra')).toBe(false);
  });

  it('la lista trae sus partes y la regla, sin nombrar a los demás', async () => {
    servidor.cuando('GET /inquilino/contratos/c1/reglas-reparto', [
      {
        servicio: 'AGUA',
        metodo: 'PERSONAS',
        desde: '2026-08',
        rige_hoy: true,
        participantes: [
          { quien: 'TU', peso: 1 },
          { quien: 'OTRA_UNIDAD', peso: 3 },
        ],
      },
    ]);
    const { raiz } = await montar(<MisPartes />, 'inquilino');
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Agua, $36.383',
        'Octubre de 2026. Falta que la des',
        'El agua, por personas',
        'Tú: 1 persona · Otra unidad: 3 personas',
      ]),
    );
    await tocar(raiz, 'mi-parte-r1');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/mi-contrato/[id]/parte',
      params: { id: 'c1', facturaId: 'r1' },
    });
  });
});

describe('las entradas', () => {
  it('en Pagos, un reclamo y una parte dicha llevan a responderlos', async () => {
    const comun = {
      contrato_id: 'c2',
      unidad: 'Apto 201',
      inmueble: 'Carrera 15',
      factura_id: 'r1',
      servicio: 'AGUA' as const,
      mes: '2026-10',
      parte_id: 'p2',
    };
    const { raiz } = await montar(
      <PorAtender
        pendientes={{
          partes_por_confirmar: {
            cantidad: 1,
            elementos: [{ ...comun, dicho_centavos: 8_186_200, dicha_en: null }],
          },
          reclamos_de_partes: {
            cantidad: 1,
            elementos: [
              {
                ...comun,
                reclamo_id: 'x1',
                motivo: 'PERSONAS_EQUIVOCADAS',
                creado_en: '2026-10-01T15:00:00.000Z',
              },
            ],
          },
        }}
      />,
    );
    await tocar(raiz, 'reclamo-x1');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/recibo-compartido/[id]/reclamo',
      params: { id: 'r1', reclamoId: 'x1' },
    });
    await tocar(raiz, 'parte-dicha-p2');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/recibo-compartido/[id]/parte',
      params: { id: 'r1', contratoId: 'c2' },
    });
  });

  it('el inicio de quien vive ahí nombra lo que le falta dar; un servidor viejo no manda nada', () => {
    expect(partesPorDar({} as never)).toEqual([]);
    const [parte] = partesPorDar({
      pendientes: {
        partes_por_dar: {
          cantidad: 1,
          elementos: [
            {
              parte_id: 'p1',
              factura_id: 'r1',
              servicio: 'AGUA',
              mes: '2026-10',
              falta_centavos: 3_638_300,
              vence: null,
            },
          ],
        },
      },
    } as never);
    expect(parte).toMatchObject({ facturaId: 'r1', detalle: 'Faltan $36.383' });
  });

  it('las alertas de una parte llevan a la lista de cada rol', () => {
    const recurso = { tipo: 'CONTRATO' as const, id: 'c1', contrato_id: 'c1', periodo: null };
    expect(destinoDeAlerta(recurso as never, 'inquilino', 'PARTE_ENVIADA')).toEqual({
      pathname: '/mi-contrato/[id]/partes',
      params: { id: 'c1' },
    });
    expect(destinoDeAlerta(recurso as never, 'arrendador', 'PARTE_RECLAMADA')).toEqual({
      pathname: '/pagos-arrendador',
    });
  });
});
