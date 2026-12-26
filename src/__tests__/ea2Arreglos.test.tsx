// EA2 B2 y B3: un arreglo por dentro para los dos roles, cómo quedó y quién paga.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import Mantenimiento from '../../app/(arrendador)/mantenimiento/index';
import Detalle from '../../app/(arrendador)/mantenimiento/[id]';
import Agregar from '../../app/(arrendador)/mantenimiento/[id]/agregar';
import CobroArrendador from '../../app/(arrendador)/mantenimiento/[id]/cobro';
import ComoQuedo from '../../app/(arrendador)/mantenimiento/[id]/como-quedo';
import Datos from '../../app/(arrendador)/mantenimiento/[id]/datos';
import Proponer from '../../app/(arrendador)/mantenimiento/[id]/proponer';
import Nuevo from '../../app/(arrendador)/mantenimiento/nuevo';
import MesArrendador from '../../app/(arrendador)/contrato/[id]/mes/[periodo]';
import OtrosArrendador from '../../app/(arrendador)/contrato/[id]/otros-cobros';
import CuentaArrendador from '../../app/(arrendador)/contrato/[id]/estado-cuenta';
import MisPagos from '../../app/(inquilino)/(pestanas)/pagos';
import OtrosInquilino from '../../app/(inquilino)/mi-contrato/[id]/otros-cobros';
import MisArreglos from '../../app/(inquilino)/(pestanas)/solicitudes';
import MiArreglo from '../../app/(inquilino)/solicitud/[id]';
import CobroInquilino from '../../app/(inquilino)/solicitud/[id]/cobro';
import Descuento from '../../app/(inquilino)/solicitud/[id]/descuento';
import Sigue from '../../app/(inquilino)/solicitud/[id]/sigue';
import { hechosDelArreglo, textoVisita } from '../mantenimiento/detalle';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import {
  arregloEa2,
  arregloInquilinoEa2,
  cobroEa2,
  cuentaEa2,
  fallo,
  mesEa2,
  otroCobroEa2,
  seguimientoEa2,
} from '../pruebas/datosEa2';
import { contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { cambiar, escribirEn, pulsar, respuestaDe } from '../pruebas/pantallas';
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
jest.mock('../componentes/v6/vibrar', () => ({
  vibrarExito: jest.fn(),
  vibrarAdvertencia: jest.fn(),
}));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
let mockFotos = 0;
jest.mock('../utilidades/foto', () => ({
  ...jest.requireActual('../utilidades/foto'),
  elegirFoto: async () => ({ tipo: 'elegida', archivo: { uri: 'file:///original.jpg' } }),
}));
jest.mock('../utilidades/comprobante', () => ({
  ...jest.requireActual('../utilidades/comprobante'),
  prepararFoto: async () => {
    mockFotos += 1;
    return {
      uri: `file:///foto-${mockFotos}.jpg`,
      name: 'foto.jpg',
      type: 'image/jpeg',
      nombreVisible: 'Foto',
    };
  },
}));
jest.setTimeout(30_000);

const { abrir, tocar, textos, cerrar, nodo, espera } = caminos({
  '/mantenimiento': ['arrendador', Mantenimiento],
  '/mantenimiento/[id]': ['arrendador', Detalle],
  '/mantenimiento/[id]/agregar': ['arrendador', Agregar],
  '/mantenimiento/[id]/cobro': ['arrendador', CobroArrendador],
  '/mantenimiento/[id]/como-quedo': ['arrendador', ComoQuedo],
  '/mantenimiento/[id]/datos': ['arrendador', Datos],
  '/mantenimiento/[id]/proponer': ['arrendador', Proponer],
  '/mantenimiento/nuevo': ['arrendador', Nuevo],
  '/contrato/[id]/mes/[periodo]': ['arrendador', MesArrendador],
  '/contrato/[id]/estado-cuenta': ['arrendador', CuentaArrendador],
  '/contrato/[id]/otros-cobros': ['arrendador', OtrosArrendador],
  '/pagos': ['inquilino', MisPagos],
  '/mi-contrato/[id]/otros-cobros': ['inquilino', OtrosInquilino],
  '/solicitudes': ['inquilino', MisArreglos],
  '/solicitud/[id]': ['inquilino', MiArreglo],
  '/solicitud/[id]/cobro': ['inquilino', CobroInquilino],
  '/solicitud/[id]/descuento': ['inquilino', Descuento],
  '/solicitud/[id]/sigue': ['inquilino', Sigue],
});

const SUYO = 'GET /solicitudes-mantenimiento/s1';
const MIO = 'GET /inquilino/solicitudes/s1';
const ESTADO = 'PATCH /solicitudes-mantenimiento/s1/estado';
const NOTAS = 'POST /solicitudes-mantenimiento/s1/seguimientos';
const COBROS = 'POST /solicitudes-mantenimiento/s1/cobros';
const de = (pantalla: string, params: Record<string, string> = {}) => ({
  pathname: `/mantenimiento/[id]${pantalla}`,
  params: { id: 's1', ...params },
});
const mia = (pantalla: string, params: Record<string, string> = {}) => ({
  pathname: `/solicitud/[id]${pantalla}`,
  params: { id: 's1', ...params },
});
const cuerpos = (ruta: string) => servidor.hechas(ruta).map((l) => l.cuerpo);
const dosToques = (raiz: ReactTestRenderer, testID: string) =>
  act(async () => {
    const boton = nodo(raiz, testID, 'onPress');
    boton.props.onPress();
    boton.props.onPress();
  });
/** La n-ésima «Elegir foto» de la pantalla. */
async function ponerFoto(raiz: ReactTestRenderer, n = 0) {
  const botones = raiz.root.findAll(
    (x) => x.props.titulo === 'Elegir foto' && typeof x.props.onPress === 'function',
  );
  await act(async () => botones[n].props.onPress());
  await espera();
}

beforeEach(() => {
  fijarReloj();
  mockFotos = 0;
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO))
    servidor.cuando(ruta, respuesta);
  servidor
    .cuando(SUYO, arregloEa2())
    .cuando(MIO, arregloInquilinoEa2())
    .cuando('GET /contratos/c1', { ...contratoDeServicios.arrendador, vinculado: true })
    .cuando('GET /inquilino/contratos/c1', contratoDeServicios.inquilino)
    .cuando('GET /contratos/c1/estado-cuenta', cuentaEa2())
    .cuando('GET /inquilino/contratos/c1/estado-cuenta', cuentaEa2());
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

describe('el detalle de quien arrienda', () => {
  it('dice la visita, quién lo arregla, lo que costó, y que ese nombre solo lo ve quien arrienda', async () => {
    servidor.cuando(
      SUYO,
      arregloEa2({
        visita_en: '2026-10-08',
        visita_franja: 'MANANA',
        lo_arreglo_nombre: 'Luis',
        lo_arreglo_telefono: '3125550190',
        costo_centavos: 18_000_000,
      }),
    );
    const texto = textos(await abrir(de('')));
    expect(texto).toContain('Humedad en la habitación');
    expect(texto).toContain('Van a ir | Jueves 8 de octubre, en la mañana');
    expect(texto).toContain('Lo arregla | Luis, 3125550190');
    expect(texto).toContain('Costó | $180.000');
    expect(texto).toContain('solo los ves tú');
    expect(texto).toContain('Hay humedad en la pared del cuarto.');
  });

  it('«Sigue dañado» va arriba con sus palabras; dice cuántas veces se reabrió y no culpa a nadie', async () => {
    servidor.cuando(
      SUYO,
      arregloEa2({
        respuesta_inquilino: 'SIGUE_DANADO',
        respondida_en: '2026-10-01T15:00:00.000Z',
        veces_reabierta: 3,
        seguimientos: [
          seguimientoEa2('n1', 'NOTA', { texto: 'Va Luis el jueves.' }),
          seguimientoEa2('n2', 'NOTA', {
            autor: 'INQUILINO',
            texto: 'Volvió a salir la mancha.',
            creado_en: '2026-10-01T15:00:01.000Z',
          }),
        ],
      }),
    );
    const texto = textos(await abrir(de('')));
    expect(texto.indexOf('Julián dice que sigue dañado')).toBeLessThan(
      texto.indexOf('Lo que ha pasado'),
    );
    expect(texto).toContain('Volvió a salir la mancha.');
    expect(texto).toContain('Se volvió a abrir 3 veces');
    expect(texto.toLowerCase()).not.toContain('culpa');
  });

  it('con más de tres cosas, las viejas se abren aparte y siguen en orden', async () => {
    servidor.cuando(
      SUYO,
      arregloEa2({
        seguimientos: ['a', 'b', 'c', 'd'].map((id, i) =>
          seguimientoEa2(id, 'NOTA', {
            texto: `Nota ${id}`,
            creado_en: `2026-09-2${7 + i > 9 ? 9 : 7 + i}T1${i}:00:00.000Z`,
          }),
        ),
      }),
    );
    const raiz = await abrir(de(''));
    expect(textos(raiz)).not.toContain('Julián lo pidió');
    await pulsar(raiz, 'Ver lo de antes (2)');
    const texto = textos(raiz);
    const orden = ['Julián lo pidió', 'Nota a', 'Nota b', 'Nota c', 'Nota d'].map((t) =>
      texto.indexOf(t),
    );
    expect(orden).toEqual([...orden].sort((a, b) => a - b));
    expect(orden[0]).toBeGreaterThan(0);
  });

  it('la factura se vuelve a pedir antes de abrirla: la URL vieja no se usa', async () => {
    servidor.cuando(SUYO, arregloEa2({ seguimientos: [seguimientoEa2('f1', 'FACTURA')] }));
    const raiz = await abrir(de(''));
    expect(textos(raiz)).toContain('Julián no la ve si no le propones pagar');
    const antes = servidor.hechas(SUYO).length;
    servidor.cuando(
      SUYO,
      arregloEa2({
        seguimientos: [
          seguimientoEa2('f1', 'FACTURA', { archivo_url: 'https://b.test/f1.jpg?token=NUEVO' }),
        ],
      }),
    );
    await tocar(raiz, 'archivo-f1');
    expect(servidor.hechas(SUYO).length).toBe(antes + 1);
    const visor = raiz.root.findAll(
      (n) => n.props.visible === true && typeof n.props.uri === 'string',
    )[0];
    expect(visor.props.uri).toContain('NUEVO');
  });

  it('un servidor viejo no manda notas ni cobros: la pantalla se queda en lo de siempre', async () => {
    const { seguimientos: _s, cobros: _c, base_legal: _b, ...viejo } = arregloEa2();
    servidor.cuando(SUYO, viejo);
    const raiz = await abrir(de(''));
    expect(textos(raiz)).not.toContain('Lo que ha pasado');
    expect(nodo(raiz, 'agregar-al-arreglo', 'onPress')).toBeUndefined();
    expect(textos(raiz)).toContain('Ya quedó arreglado');
  });
});

describe('la visita, las notas y los datos', () => {
  it('guarda solo lo que cambió; sin cambios no pide nada', async () => {
    servidor.cuando('PATCH /solicitudes-mantenimiento/s1', arregloEa2());
    let raiz = await abrir(de('/datos'));
    await pulsar(raiz, 'Guardar');
    expect(servidor.hechas('PATCH /solicitudes-mantenimiento/s1')).toHaveLength(0);
    expect(navegacion.back).toHaveBeenCalled();
    raiz = await abrir(de('/datos'));
    await escribirEn(raiz, 'Nombre de quien arregla', 'Luis');
    await pulsar(raiz, 'Guardar');
    expect(cuerpos('PATCH /solicitudes-mantenimiento/s1')).toEqual([{ lo_arreglo_nombre: 'Luis' }]);
  });

  it('una nota repetida tras un fallo lleva la misma clave y conserva lo escrito', async () => {
    servidor.cuando(NOTAS, fallo('ERROR', undefined, 500));
    const raiz = await abrir(de('/agregar'));
    await escribirEn(raiz, '¿Qué pasó?', 'Va Luis el jueves.');
    await pulsar(raiz, 'Guardar');
    servidor.cuando(NOTAS, arregloEa2());
    await pulsar(raiz, 'Guardar');
    const [a, b] = servidor.hechas(NOTAS);
    expect(a.cuerpo).toEqual({ tipo: 'NOTA', texto: 'Va Luis el jueves.' });
    expect(b.encabezados).toEqual(a.encabezados);
    expect(navegacion.back).toHaveBeenCalled();
  });

  it('una nota vacía no se envía', async () => {
    const raiz = await abrir(de('/agregar'));
    await pulsar(raiz, 'Guardar');
    expect(servidor.hechas(NOTAS)).toHaveLength(0);
    expect(textos(raiz)).toContain('Escribe la nota.');
  });
});

describe('¿cómo quedó?', () => {
  it('todo es opcional: con un toque queda terminado, y un doble toque no lo manda dos veces', async () => {
    servidor.cuando(ESTADO, arregloEa2({ estado: 'RESUELTO' }));
    const raiz = await abrir(de('/como-quedo'));
    await act(async () => {
      const guardar = raiz.root.findAll(
        (n) => n.props.titulo === 'Guardar' && typeof n.props.onPress === 'function',
      )[0];
      guardar.props.onPress();
      guardar.props.onPress();
    });
    expect(cuerpos(ESTADO)).toEqual([{ estado: 'RESUELTO' }]);
    expect(textos(raiz)).toContain('Quedó arreglado');
  });

  it('si la foto falla, dice que ya quedó terminado y al repetir solo manda lo que falta', async () => {
    servidor.cuando(ESTADO, arregloEa2({ estado: 'RESUELTO' }));
    servidor.cuando(NOTAS, fallo('ERROR', undefined, 500));
    servidor.cuando(COBROS, arregloEa2({ estado: 'RESUELTO', cobros: [cobroEa2()] }));
    const raiz = await abrir(de('/como-quedo'));
    await ponerFoto(raiz);
    await escribirEn(raiz, '¿Cuánto costó? (opcional)', '180.000');
    expect(textos(raiz)).toContain('Queda por tu cuenta');
    await tocar(raiz, 'quien-paga-MITAD');
    expect(textos(raiz)).toContain('Le propones pagar $90.000');
    await escribirEn(raiz, '¿Por qué se lo propones?', 'El tubo se rompió.');
    await pulsar(raiz, 'Guardar');
    expect(textos(raiz)).toContain(
      'El arreglo ya quedó como terminado. Falta guardar la foto y la propuesta de quién paga.',
    );
    expect(cuerpos(COBROS)).toEqual([]);
    servidor.cuando(NOTAS, arregloEa2({ estado: 'RESUELTO' }));
    await pulsar(raiz, 'Guardar lo que falta');
    expect(cuerpos(ESTADO)).toEqual([{ estado: 'RESUELTO', costo_centavos: 18_000_000 }]);
    expect(servidor.hechas(NOTAS)[1].encabezados).toEqual(servidor.hechas(NOTAS)[0].encabezados);
    expect(cuerpos(COBROS)).toEqual([{ valor_centavos: 9_000_000, motivo: 'El tubo se rompió.' }]);
    expect(textos(raiz)).toContain('No es deuda hasta que la acepte');
  });

  it('proponer pide el porqué y no pasa del costo', async () => {
    servidor.cuando(SUYO, arregloEa2({ estado: 'RESUELTO', costo_centavos: 18_000_000 }));
    servidor.cuando(COBROS, arregloEa2());
    const raiz = await abrir(de('/proponer'));
    await tocar(raiz, 'quien-paga-OTRO');
    await escribirEn(raiz, 'Valor', '200.000');
    await pulsar(raiz, 'Proponérselo a Julián');
    expect(textos(raiz)).toContain('No puede ser más de lo que costó: $180.000.');
    expect(textos(raiz)).toContain('Cuéntale por qué se lo propones.');
    expect(cuerpos(COBROS)).toEqual([]);
  });
});

describe('anotar un arreglo', () => {
  const NUEVO = 'POST /contratos/c1/arreglos';

  it('ya terminado, con las respuestas puestas, y repite con la misma clave', async () => {
    servidor.cuando(NUEVO, fallo('ERROR', undefined, 500));
    const raiz = await abrir({ pathname: '/mantenimiento/nuevo', params: { contratoId: 'c1' } });
    await escribirEn(raiz, '¿Qué se dañó?', 'La cerradura de la puerta');
    expect(respuestaDe(raiz, 'Lo pidió')).toBe('Julián');
    await cambiar(raiz, 'Cómo va');
    await tocar(raiz, 'como-va-LISTO');
    expect(respuestaDe(raiz, 'Quedó')).toBe('Hoy');
    expect(textos(raiz)).toContain('Julián recibe el aviso. El costo no lo ve.');
    await pulsar(raiz, 'Guardar');
    servidor.cuando(NUEVO, arregloEa2({ id: 's9' }));
    await pulsar(raiz, 'Guardar');
    const [a, b] = servidor.hechas(NUEVO);
    expect(a.cuerpo).toEqual({
      descripcion: 'La cerradura de la puerta',
      pedida_por: 'INQUILINO',
      resuelta_el: '2026-10-02',
    });
    expect(b.encabezados).toEqual(a.encabezados);
    expect(navegacion.replace).toHaveBeenCalledWith({
      pathname: '/mantenimiento/[id]',
      params: { id: 's9' },
    });
  });

  it('sin decir de quién, se escoge la persona; en un contrato terminado solo se anota lo que ya quedó', async () => {
    servidor.cuando('GET /contratos/c1', {
      ...contratoDeServicios.arrendador,
      estado: 'VENCIDO',
      vinculado: false,
    });
    const raiz = await abrir('/mantenimiento/nuevo');
    expect(textos(raiz)).toContain('¿Dónde fue?');
    await tocar(raiz, 'cara-c1');
    expect(respuestaDe(raiz, 'Cómo va')).toBeUndefined();
    expect(respuestaDe(raiz, 'Quedó')).toBe('Hoy');
    expect(textos(raiz)).toContain('Solo lo ves tú.');
  });
});

describe('quien vive ahí', () => {
  const listo = {
    estado: 'RESUELTO',
    resuelta_en: '2026-09-29T15:00:00.000Z',
    dias_que_tomo: 3,
  } as const;
  const RESPUESTA = 'POST /inquilino/solicitudes/s1/respuesta';

  it('dice si quedó bien; nunca ve costo ni factura', async () => {
    servidor.cuando(MIO, arregloInquilinoEa2(listo)).cuando(RESPUESTA, arregloInquilinoEa2(listo));
    const raiz = await abrir(mia(''));
    const texto = textos(raiz);
    expect(texto).toContain('¿Quedó bien?');
    expect(texto).toContain('Rodrigo dice que ya está listo');
    expect(texto).toContain('Se demoró | 3 días');
    expect(texto).not.toMatch(/Costó|\$/);
    await dosToques(raiz, 'quedo-bien');
    expect(cuerpos(RESPUESTA)).toEqual([{ respuesta: 'QUEDO_BIEN' }]);
  });

  it('«Sigue dañado» pide texto o foto', async () => {
    servidor.cuando(MIO, arregloInquilinoEa2(listo)).cuando(RESPUESTA, arregloInquilinoEa2());
    let raiz = await abrir(mia(''));
    await tocar(raiz, 'sigue-danado');
    expect(navegacion.push).toHaveBeenCalledWith(mia('/sigue'));
    raiz = await abrir(mia('/sigue'));
    await pulsar(raiz, 'Decírselo a Rodrigo');
    expect(textos(raiz)).toContain('Cuenta qué pasa o pon una foto.');
    await ponerFoto(raiz);
    await pulsar(raiz, 'Decírselo a Rodrigo');
    expect(servidor.hechas(RESPUESTA)).toMatchObject([
      {
        cuerpo: { respuesta: 'SIGUE_DANADO' },
        campo: 'foto',
        archivo: { uri: 'file:///foto-1.jpg' },
      },
    ]);
    expect(navegacion.back).toHaveBeenCalled();
  });

  it('en la lista, lo que falta por responder va aparte y arriba', async () => {
    servidor.cuando('GET /inquilino/solicitudes?contratoId=c1', [
      arregloInquilinoEa2(listo),
      arregloInquilinoEa2({
        id: 's2',
        titulo: 'La puerta',
        ...listo,
        respuesta_inquilino: 'QUEDO_BIEN',
      }),
      arregloInquilinoEa2({ id: 's3', titulo: 'De antes', estado: 'RESUELTO' }),
    ]);
    const raiz = await abrir('/solicitudes');
    const grupo = raiz.root.findAll((n) => n.props.testID === 'arreglos-por-decir')[0];
    expect(grupo.findAll((n) => n.props.testID === 'fila-arreglo' && n.props.titulo)).toHaveLength(
      1,
    );
    expect(textos(raiz)).not.toContain('La puerta');
  });

  it('quien propuso solo puede retirar; nunca aceptar lo suyo', async () => {
    servidor.cuando(SUYO, arregloEa2({ cobros: [cobroEa2()] }));
    servidor.cuando('POST /solicitudes-mantenimiento/s1/cobros/k1/retirar', arregloEa2());
    for (const ruta of [de(''), de('/cobro', { cobroId: 'k1' })]) {
      const raiz = await abrir(ruta);
      expect(textos(raiz)).toContain('Falta que Julián responda');
      expect(textos(raiz)).not.toContain('Aceptar');
      expect(nodo(raiz, 'boton-decision', 'onPress')).toBeUndefined();
      await tocar(raiz, 'cobro-propuesto-retirar');
    }
    expect(servidor.hechas('POST /solicitudes-mantenimiento/s1/cobros/k1/retirar')).toHaveLength(2);
  });

  it('antes de aceptar ve el valor, el porqué, el costo y qué pasa; sin casilla no se acepta', async () => {
    const ACEPTAR = 'POST /inquilino/solicitudes/s1/cobros/k1/respuesta';
    servidor
      .cuando(
        MIO,
        arregloInquilinoEa2({
          cobros: [cobroEa2()],
          seguimientos: [seguimientoEa2('f1', 'FACTURA')],
          base_legal: ['ley820-art9-num2'],
        }),
      )
      .cuando(ACEPTAR, arregloInquilinoEa2());
    const raiz = await abrir(mia('/cobro', { cobroId: 'k1' }));
    const texto = textos(raiz);
    for (const t of [
      'Rodrigo te propone pagar',
      '$90.000',
      'El tubo se rompió al colgar el mueble.',
      'Ver la factura',
      'Costó $180.000',
      'Si no aceptas, no te lo pueden cobrar aquí',
      'No se suma al arriendo',
      'Ley 820 de 2003, artículo 9, numeral 2',
      'No estoy de acuerdo',
    ]) {
      expect(texto).toContain(t);
    }
    expect(nodo(raiz, 'boton-decision', 'onPress').props.deshabilitado).toBe(true);
    await tocar(raiz, 'casilla-entiendo').catch(async () => {
      const casilla = raiz.root.findAll(
        (n) => n.props.testID === 'casilla-entiendo' && n.props.onCambiar,
      )[0];
      await act(async () => casilla.props.onCambiar(true));
    });
    await dosToques(raiz, 'boton-decision');
    expect(cuerpos(ACEPTAR)).toEqual([{ respuesta: 'ACEPTO' }]);
  });

  it('la parte aceptada se paga aparte, con su cobro y no con un mes', async () => {
    servidor.cuando(
      MIO,
      arregloInquilinoEa2({
        cobros: [
          cobroEa2({
            estado: 'ACEPTADO',
            cerrado_en: '2026-10-01T16:00:00.000Z',
            pendiente_centavos: 4_000_000,
          }),
        ],
      }),
    );
    const raiz = await abrir(mia('/cobro', { cobroId: 'k1' }));
    expect(textos(raiz)).toContain('Faltan $40.000');
    await tocar(raiz, 'pagar-cobro');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/mi-contrato/[id]/abonar',
      params: { id: 'c1', cobroId: 'k1' },
    });
  });
});

describe('el descuento', () => {
  const VISTA = 'GET /inquilino/solicitudes/s1/cobros/vista-previa?valor_centavos=50000000';
  const PEDIR = 'POST /inquilino/solicitudes/s1/cobros';
  const meses = [
    { periodo: '2026-10-01T00:00:00.000Z', valor_centavos: 30_000_000 },
    { periodo: '2026-11-01T00:00:00.000Z', valor_centavos: 20_000_000 },
  ];

  it('quien vive ahí ve mes por mes lo que dice el servidor y la factura es obligatoria', async () => {
    servidor
      .cuando(VISTA, {
        valor_centavos: 50_000_000,
        descuentos: meses,
        base_legal: ['ley820-art27'],
      })
      .cuando(PEDIR, arregloInquilinoEa2());
    const raiz = await abrir(mia('/descuento'));
    await escribirEn(raiz, 'Lo que dice la factura', '500.000');
    await espera(450);
    await espera();
    const texto = textos(raiz);
    expect(texto).toContain('Octubre | Pagarías $1.000.000 | – $300.000');
    expect(texto).toContain('Noviembre | Pagarías $1.100.000 | – $200.000');
    expect(texto).toContain('Ley 820 de 2003, artículo 27');
    expect(texto).toContain('Sigues pagando completo hasta que acepte');
    await pulsar(raiz, 'Pedírselo a Rodrigo');
    expect(textos(raiz)).toContain('Pon la foto o el PDF de la factura.');
    await ponerFoto(raiz);
    await pulsar(raiz, 'Pedírselo a Rodrigo');
    expect(servidor.hechas(PEDIR)).toMatchObject([
      {
        cuerpo: { valor_centavos: '50000000' },
        campo: 'factura',
        archivo: { uri: 'file:///foto-1.jpg' },
      },
    ]);
  });

  it('quien arrienda ve cuánto recibiría cada mes antes de aceptar', async () => {
    const descuento = cobroEa2({
      sentido: 'SE_LE_DESCUENTA',
      propuesto_por: 'INQUILINO',
      valor_centavos: 50_000_000,
      costo_centavos: null,
      motivo: null,
      descuentos: meses.map((m) => ({ ...m, quitado: false })),
    });
    servidor.cuando(
      SUYO,
      arregloEa2({
        cobros: [descuento],
        seguimientos: [seguimientoEa2('f2', 'FACTURA', { autor: 'INQUILINO' })],
      }),
    );
    const raiz = await abrir(de('/cobro', { cobroId: 'k1' }));
    const texto = textos(raiz);
    expect(texto).toContain('Julián pagó un arreglo de');
    expect(texto).toContain('Ver la factura');
    expect(texto).toContain('Octubre | Recibirías $1.000.000');
    expect(texto).toContain('El descuento no cuenta como plata recibida');
    expect(texto).toContain('Aceptar el descuento');
  });

  it('quitar lo que falta: lo pide uno y responde el otro', async () => {
    const aceptado = cobroEa2({
      sentido: 'SE_LE_DESCUENTA',
      propuesto_por: 'INQUILINO',
      estado: 'ACEPTADO',
      cerrado_en: '2026-10-01T16:00:00.000Z',
      valor_centavos: 50_000_000,
      descuentos: meses.map((m) => ({ ...m, quitado: false })),
    });
    servidor
      .cuando(SUYO, arregloEa2({ cobros: [aceptado] }))
      .cuando(
        'GET /contratos/c1/estado-cuenta',
        cuentaEa2({
          periodos: [
            mesEa2('2026-10', 'PENDIENTE', {
              descuentoCentavos: 30_000_000,
              aPagarCentavos: 100_000_000,
            }),
          ],
        }),
      )
      .cuando('POST /solicitudes-mantenimiento/s1/cobros/k1/quitar-descuento', arregloEa2());
    let raiz = await abrir(de('/cobro', { cobroId: 'k1' }));
    expect(textos(raiz)).toContain('Octubre | Recibes $1.000.000');
    await dosToques(raiz, 'pedir-quitar');
    expect(
      servidor.hechas('POST /solicitudes-mantenimiento/s1/cobros/k1/quitar-descuento'),
    ).toHaveLength(1);

    const pedido = { ...aceptado, quitar_pedido_por: 'ARRENDADOR' as const };
    servidor.cuando(SUYO, arregloEa2({ cobros: [pedido] }));
    raiz = await abrir(de('/cobro', { cobroId: 'k1' }));
    expect(textos(raiz)).toContain('Falta que Julián responda');
    expect(nodo(raiz, 'boton-decision', 'onPress')).toBeUndefined();
    expect(nodo(raiz, 'pedir-quitar', 'onPress')).toBeUndefined();

    servidor.cuando(MIO, arregloInquilinoEa2({ cobros: [pedido] }));
    raiz = await abrir(mia('/cobro', { cobroId: 'k1' }));
    expect(textos(raiz)).toContain('Rodrigo pide que ya no se descuente lo que falta');
    expect(textos(raiz)).toContain('Aceptar que no se descuente');
  });
});

describe('la cuenta', () => {
  const conCobro = cuentaEa2({
    otros_cobros: [otroCobroEa2({ pagado: 4_000_000, pendiente: 5_000_000 })],
    descuentos_por_venir: [{ periodo: '2026-11-01T00:00:00.000Z', valor_centavos: 20_000_000 }],
  });
  beforeEach(() =>
    servidor
      .cuando('GET /contratos/c1/estado-cuenta', conCobro)
      .cuando('GET /inquilino/contratos/c1/estado-cuenta', conCobro),
  );

  it.each([
    ['arrendador', '/contrato/[id]', '/contrato/[id]/estado-cuenta', 'Anotar un abono', '/me-pago'],
    ['inquilino', '/mi-contrato/[id]', '/pagos', 'Pagar o abonar', '/mi-contrato/[id]/abonar'],
  ])('%s: dice de qué arreglo, cuánto falta y lleva a pagarlo aparte', async (_rol, base, cuenta, accion, destino) => {
    let raiz = await abrir({ pathname: cuenta, params: { id: 'c1' } });
    expect(textos(raiz)).toContain('Arreglo: Humedad en la habitación | Faltan $50.000');
    await tocar(raiz, 'otros-cobros');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: `${base}/otros-cobros`,
      params: { id: 'c1' },
    });
    raiz = await abrir({ pathname: `${base}/otros-cobros`, params: { id: 'c1' } });
    const texto = textos(raiz);
    expect(texto).toContain('Van $40.000. Faltan $50.000');
    expect(texto).toMatch(/Noviembre \| (Recibes|Pagas) \$1\.100\.000 \| – \$200\.000/);
    expect(texto).toContain(accion);
    await tocar(raiz, 'pagar-k1');
    expect(navegacion.push).toHaveBeenLastCalledWith(
      expect.objectContaining({ pathname: destino, params: expect.objectContaining({ cobroId: 'k1' }) }),
    );
  });

  it('el mes con descuento dice arriendo, descuento y a pagar', async () => {
    servidor.cuando(
      'GET /contratos/c1/estado-cuenta',
      cuentaEa2({
        periodos: [
          mesEa2('2026-10', 'PENDIENTE', { descuentoCentavos: 30_000_000, aPagarCentavos: 100_000_000 }),
        ],
      }),
    );
    const raiz = await abrir({
      pathname: '/contrato/[id]/mes/[periodo]',
      params: { id: 'c1', periodo: '2026-10' },
    });
    const texto = textos(raiz);
    expect(texto).toContain('Arriendo | $1.300.000');
    expect(texto).toContain('Descuento | Por un arreglo que ya pagó | – $300.000');
    expect(texto).toContain('A pagar | $1.000.000');
  });
});

describe('segunda vuelta (B10)', () => {
  const quitado = cobroEa2({
    sentido: 'SE_LE_DESCUENTA',
    propuesto_por: 'INQUILINO',
    estado: 'ACEPTADO',
    cerrado_en: '2026-08-20T16:00:00.000Z',
    valor_centavos: 50_000_000,
    descuentos: [
      { periodo: '2026-09-01T00:00:00.000Z', valor_centavos: 30_000_000, quitado: false },
      { periodo: '2026-10-01T00:00:00.000Z', valor_centavos: 20_000_000, quitado: true },
    ],
  });

  it('si se quitó lo que faltaba, no se dice que se descuenta todo ni se ofrece quitarlo otra vez', async () => {
    servidor
      .cuando(SUYO, arregloEa2({ cobros: [quitado] }))
      .cuando(MIO, arregloInquilinoEa2({ cobros: [quitado] }));
    let raiz = await abrir(de('/cobro', { cobroId: 'k1' }));
    expect(textos(raiz)).toContain('Se quitó lo que faltaba por descontar');
    expect(textos(raiz)).toContain('Septiembre');
    expect(nodo(raiz, 'pedir-quitar', 'onPress')).toBeUndefined();
    raiz = await abrir(mia(''));
    expect(textos(raiz)).not.toContain('Te descuentan $500.000');
    expect(textos(raiz)).toContain('Se quitó lo que faltaba por descontar');
  });

  it('antes de aceptar que no se descuente, se ve qué meses cambian y cuánto se pagaría', async () => {
    const pedido = {
      ...quitado,
      quitar_pedido_por: 'ARRENDADOR' as const,
      descuentos: quitado.descuentos.map((d) => ({ ...d, quitado: false })),
    };
    servidor
      .cuando(MIO, arregloInquilinoEa2({ cobros: [pedido] }))
      .cuando(
        'GET /inquilino/contratos/c1/estado-cuenta',
        cuentaEa2({
          periodos: [
            mesEa2('2026-09', 'PAGADO', { descuentoCentavos: 30_000_000, aPagarCentavos: 100_000_000 }),
            mesEa2('2026-10', 'PENDIENTE', { descuentoCentavos: 20_000_000, aPagarCentavos: 110_000_000 }),
          ],
        }),
      );
    const raiz = await abrir(mia('/cobro', { cobroId: 'k1' }));
    expect(textos(raiz)).toContain(
      'Si aceptas, ya no se descuenta | Octubre | Pagarías $1.300.000 | $200.000',
    );
  });

  it('lo que se corrige después de un fallo a medias también se guarda', async () => {
    servidor
      .cuando(ESTADO, arregloEa2({ estado: 'RESUELTO' }))
      .cuando(NOTAS, fallo('ERROR', undefined, 500))
      .cuando('PATCH /solicitudes-mantenimiento/s1', arregloEa2({ estado: 'RESUELTO' }));
    const raiz = await abrir(de('/como-quedo'));
    await ponerFoto(raiz);
    await escribirEn(raiz, '¿Cuánto costó? (opcional)', '180.000');
    await pulsar(raiz, 'Guardar');
    await escribirEn(raiz, '¿Cuánto costó? (opcional)', '200.000');
    servidor.cuando(NOTAS, arregloEa2({ estado: 'RESUELTO' }));
    await pulsar(raiz, 'Guardar lo que falta');
    expect(cuerpos('PATCH /solicitudes-mantenimiento/s1')).toEqual([
      { costo_centavos: 20_000_000 },
    ]);
    expect(textos(raiz)).toContain('Quedó arreglado');
  });

  it('un dato que se borra se manda borrado', async () => {
    servidor
      .cuando(SUYO, arregloEa2({ costo_centavos: 18_000_000 }))
      .cuando(ESTADO, arregloEa2({ estado: 'RESUELTO' }))
      .cuando('PATCH /solicitudes-mantenimiento/s1', arregloEa2({ estado: 'RESUELTO' }));
    const raiz = await abrir(de('/como-quedo'));
    await escribirEn(raiz, '¿Cuánto costó? (opcional)', '');
    await pulsar(raiz, 'Guardar');
    expect(cuerpos('PATCH /solicitudes-mantenimiento/s1')).toEqual([{ costo_centavos: null }]);
  });

  it('si ya había otra propuesta, no dice que la suya llegó', async () => {
    servidor
      .cuando(ESTADO, arregloEa2({ estado: 'RESUELTO' }))
      .cuando(COBROS, fallo('YA_HAY_UN_COBRO'));
    const raiz = await abrir(de('/como-quedo'));
    await escribirEn(raiz, '¿Cuánto costó? (opcional)', '180.000');
    await tocar(raiz, 'quien-paga-MITAD');
    await escribirEn(raiz, '¿Por qué se lo propones?', 'El tubo se rompió.');
    await pulsar(raiz, 'Guardar');
    expect(textos(raiz)).not.toContain('También le llega tu propuesta');
    expect(textos(raiz)).toContain('Falta guardar la propuesta de quién paga');
  });

  it('lo que anotó quien arrienda no dice que lo pidió la otra persona', async () => {
    const propio = { pedida_por: 'ARRENDADOR', anotada_por: 'ARRENDADOR' } as const;
    servidor.cuando(MIO, arregloInquilinoEa2(propio)).cuando(
      'GET /inquilino/solicitudes?contratoId=c1',
      [arregloInquilinoEa2(propio)],
    );
    let raiz = await abrir(mia(''));
    expect(textos(raiz)).not.toContain('Lo enviaste');
    raiz = await abrir('/solicitudes');
    expect(textos(raiz)).toContain('Lo anotaron el 26 de septiembre');
    expect(textos(raiz)).not.toContain('Lo pediste');
  });

  it('de un arreglo de antes, sin fecha de cierre, no se pregunta si quedó bien', async () => {
    const viejo = { estado: 'RESUELTO', resuelta_en: null } as const;
    servidor.cuando(MIO, arregloInquilinoEa2(viejo)).cuando(SUYO, arregloEa2(viejo));
    let raiz = await abrir(mia(''));
    expect(textos(raiz)).not.toContain('¿Quedó bien?');
    raiz = await abrir(de(''));
    expect(textos(raiz)).not.toContain('todavía no ha dicho si quedó bien');
  });

  it('un valor que el servidor no puede guardar se dice en el campo', async () => {
    const raiz = await abrir(de('/como-quedo'));
    await escribirEn(raiz, '¿Cuánto costó? (opcional)', '25.000.000');
    expect(textos(raiz)).toContain('Aquí se puede guardar hasta $21.474.836.');
  });

  it('una franja, una nota o un estado que la app no conozca no dejan un hueco', () => {
    expect(textoVisita('2026-10-29', 'NOCHE' as never)).toBe('Jueves 29 de octubre');
    const hechos = hechosDelArreglo(
      arregloEa2({ seguimientos: [seguimientoEa2('n1', 'AUDIO' as never)] }),
      'arrendador',
      'Julián',
    );
    expect(hechos.every((h) => Boolean(h.que) && Boolean(h.dibujo))).toBe(true);
  });
});
