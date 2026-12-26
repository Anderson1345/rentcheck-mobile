// EA1 A3: un arriendo que ya existe, de la pantalla al servidor (de mentira): registrarlo, su contrato y el saldo de antes.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import Contratos from '../../app/(arrendador)/(pestanas)/contratos-arrendador';
import Existente from '../../app/(arrendador)/contrato/existente';
import YaVive from '../../app/(arrendador)/contrato/ya-vive';
import DetalleContrato from '../../app/(arrendador)/contrato/[id]/index';
import Corregir from '../../app/(arrendador)/contrato/[id]/corregir';
import Documentos from '../../app/(arrendador)/contrato/[id]/documentos';
import EstadoCuenta from '../../app/(arrendador)/contrato/[id]/estado-cuenta';
import SaldoArrendador from '../../app/(arrendador)/contrato/[id]/saldo';
import MisPagos from '../../app/(inquilino)/(pestanas)/pagos';
import Abonar from '../../app/(inquilino)/mi-contrato/[id]/abonar';
import SaldoInquilino from '../../app/(inquilino)/mi-contrato/[id]/saldo';
import { destinoDeAlerta } from '../alertas/destino';
import { ErrorApi, ErrorTimeout } from '../api/cliente';
import { MENSAJE_AUN_NO_DISPONIBLE } from '../api/errores';
import { SelectorComprobante } from '../componentes/pagos/SelectorComprobante';
import { archivoDeDocumento } from '../contratos/lectura';
import { CLAVE_BORRADOR_EXISTENTE, leerBorradorExistente } from '../existente/borrador';
import {
  cuentasDesde,
  DATOS_VACIOS,
  desdeElegido,
  erroresExistente,
  opcionesDesde,
} from '../existente/reglas';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { contratoListaEjemplo } from '../pruebas/datosContratos';
import { inmuebleEjemplo, unidadEjemplo } from '../pruebas/datosInmuebles';
import { desacuerdoEjemplo, pagoEjemplo } from '../pruebas/datosPagos';
import { navegacion } from '../pruebas/navegacion';
import { cambiar, campoDe, escribirEn, hayBoton, pulsar, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, HOY_PRUEBAS, restaurarReloj } from '../pruebas/reloj';
import { servidor } from '../pruebas/servidor';
import type { DatosSesion } from '../sesion/tipos';

const mockLlavero = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockLlavero.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockLlavero.set(k, v),
  deleteItemAsync: async (k: string) => void mockLlavero.delete(k),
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

const arrendador: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};
const inquilino: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Gloria Peña', correo: 'gloria@ejemplo.com' },
};
const fallo = (status: number, codigo: string | null, mensaje: string) =>
  new ErrorApi({ status, codigo, mensaje });

const espera = (ms = 10) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
const existe = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID).length > 0;
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  const nodo = raiz.root.find(
    (n) =>
      n.props.testID === testID &&
      (typeof n.props.onPress === 'function' || typeof n.props.onElegir === 'function'),
  );
  await act(async () => (nodo.props.onPress ?? nodo.props.onElegir)());
};
const ponerFecha = async (raiz: ReactTestRenderer, etiqueta: string, fecha: string) => {
  const campo = raiz.root.find((n) => n.props.etiqueta === etiqueta && 'hoy' in n.props);
  await act(async () => campo.props.onCambio(fecha));
};
const ponerDinero = async (raiz: ReactTestRenderer, etiqueta: string, centavos: number) => {
  const campo = raiz.root.find((n) => n.props.etiqueta === etiqueta && 'valorCentavos' in n.props);
  await act(async () => campo.props.onCambio(centavos));
};
const ponerArchivo = async (raiz: ReactTestRenderer) =>
  act(async () =>
    raiz.root.findByType(SelectorComprobante).props.onCambio({
      uri: 'file:///hoja.jpg',
      name: 'comprobante.jpg',
      type: 'image/jpeg',
      nombreVisible: 'hoja.jpg',
    }),
  );

const RUTA = 'POST /contratos/existente';
const registrado = (extra: object = {}) => ({
  id: 'c9',
  origen: 'YA_EXISTIA',
  acuerdo: 'DE_PALABRA',
  supera_tope: false,
  codigo_acceso: { codigo: 'ABCD2345', expira_en: '2099-01-01T00:00:00.000Z' },
  ...extra,
});

beforeEach(() => {
  fijarReloj();
  mockLlavero.clear();
  servidor.reiniciar();
  navegacion.reiniciar({});
  servidor
    .cuando('GET /inmuebles', [])
    .cuando('GET /contratos', [])
    .cuando('GET /inquilinos', [])
    .cuando(RUTA, registrado());
});
afterEach(restaurarReloj);

const montar = async (pantalla: React.ReactElement, sesion = arrendador) => {
  const r = await renderizarPantalla(
    sesion === inquilino ? (
      <ContratoSeleccionadoProvider>{pantalla}</ContratoSeleccionadoProvider>
    ) : (
      pantalla
    ),
    sesion,
  );
  await espera();
  return r;
};

async function llenarPrimero(raiz: ReactTestRenderer) {
  await escribirEn(raiz, '¿Cómo le dices al lugar?', 'Apto de Gloria');
  await escribirEn(raiz, 'Dirección', 'Calle 10 # 4-20');
  await escribirEn(raiz, 'Ciudad', 'Ibagué');
  await tocar(raiz, 'tipo-APARTAMENTO');
  await escribirEn(raiz, 'Nombre', 'Gloria Peña');
  await escribirEn(raiz, 'Celular', '3001234567');
}
async function llenarSegundo(raiz: ReactTestRenderer) {
  await ponerDinero(raiz, 'Arriendo mensual', 85_000_000);
  await tocar(raiz, 'dia-5');
  await ponerFecha(raiz, 'Vive ahí desde', '2023-03-15');
  await tocar(raiz, 'acuerdo-DE_PALABRA');
}

describe('registrar un arriendo que ya existe', () => {
  it('en tres pasos: sin contrato nuevo, desde el mes entrante y con lo que debía de antes', async () => {
    const { raiz } = await montar(<Existente />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['¿Quién vive ahí?', 'No tienes que hacer otro contrato', '1 de 3']),
    );
    // Sin datos no avanza y dice qué falta.
    await tocar(raiz, 'seguir-existente');
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Escribe cómo le dices.', 'Escoge qué es.', 'Escribe el celular.']),
    );
    await llenarPrimero(raiz);
    await tocar(raiz, 'seguir-existente');

    expect(textosDe(raiz)).toContain('¿Cuánto paga Gloria?');
    await llenarSegundo(raiz);
    await tocar(raiz, 'seguir-existente');

    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Lo de antes no aparece como deuda',
        'Desde noviembre',
        'Desde octubre',
        'Desde marzo de 2023',
        'Tendrías que anotar 44 meses',
      ]),
    );
    await tocar(raiz, 'debe-SI');
    await tocar(raiz, 'seguir-existente');
    expect(servidor.hechas(RUTA)).toHaveLength(0);
    expect(textosDe(raiz)).toContain('Escribe cuánto te debe, o marca que no.');
    await ponerDinero(raiz, '¿Cuánto en total?', 40_000_000);
    await tocar(raiz, 'seguir-existente');

    const [llamada] = servidor.hechas(RUTA);
    expect(llamada.cuerpo).toEqual({
      lugar_nuevo: {
        nombre: 'Apto de Gloria',
        direccion: 'Calle 10 # 4-20',
        ciudad: 'Ibagué',
        tipo: 'APARTAMENTO',
      },
      inquilino_nuevo: { nombre: 'Gloria Peña', telefono: '3001234567' },
      canon_centavos: 85_000_000,
      dia_pago: 5,
      fecha_inicio: '2023-03-15',
      acuerdo: 'DE_PALABRA',
      cuentas_desde: '2026-11-01',
      saldo_anterior_centavos: 40_000_000,
    });
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Listo, ya llevas el arriendo de Gloria',
        'El acuerdo que tienen sigue igual: aquí no se hizo un contrato nuevo.',
        'Invitar a Gloria',
      ]),
    );
    expect(existe(raiz, 'supera-tope')).toBe(false);
    expect(mockLlavero.has(CLAVE_BORRADOR_EXISTENTE)).toBe(false);
    await pulsar(raiz, 'Por ahora solo yo');
    expect(navegacion.replace).toHaveBeenCalledWith({
      pathname: '/contrato/[id]',
      params: { id: 'c9' },
    });
  });

  const A_MEDIAS = {
    version: 1,
    arrendadorId: 'a1',
    paso: 2,
    clave: null,
    datos: {
      ...DATOS_VACIOS,
      lugarNombre: 'Local de la 10',
      direccion: 'Calle 10 # 4-20',
      ciudad: 'Ibagué',
      tipo: 'APARTAMENTO',
      nombre: 'Gloria Peña',
      telefono: '3001234567',
      canonCentavos: 85_000_000,
      diaPago: '5',
      inicio: '2023-03-15',
      acuerdo: 'ESCRITO',
    },
  };

  it('sin respuesta: conserva todo, no se duplica con doble toque y reintenta con la misma clave, aun al reabrir', async () => {
    mockLlavero.set(CLAVE_BORRADOR_EXISTENTE, JSON.stringify(A_MEDIAS));
    navegacion.reiniciar({ continuar: '1' });
    servidor.cuando(RUTA, new ErrorTimeout());
    const { raiz } = await montar(<Existente />);
    const boton = raiz.root.find(
      (n) => n.props.testID === 'seguir-existente' && typeof n.props.onPress === 'function',
    );
    await act(async () => {
      boton.props.onPress();
      boton.props.onPress();
    });
    await espera();
    expect(servidor.hechas(RUTA)).toHaveLength(1);
    const clave = servidor.hechas(RUTA)[0].encabezados?.['Idempotency-Key'];
    expect(clave).toBeTruthy();
    expect(hayBoton(raiz, 'Guardar')).toBe(true);
    await act(async () => raiz.unmount());

    servidor.cuando(RUTA, registrado({ supera_tope: true, acuerdo: 'ESCRITO' }));
    const otra = await montar(<Existente />);
    await tocar(otra.raiz, 'seguir-existente');
    await espera();
    expect(servidor.hechas(RUTA)).toHaveLength(2);
    expect(servidor.hechas(RUTA)[1].encabezados?.['Idempotency-Key']).toBe(clave);
    // El tope se dice, no se frena.
    expect(textosDe(otra.raiz)).toContain('El arriendo pasa del tope legal');
    await pulsar(otra.raiz, 'Subir el contrato escrito');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/documentos',
      params: { id: 'c9' },
    });
  });

  it('con uno a medias pregunta; el de otra cuenta se borra', async () => {
    mockLlavero.set(CLAVE_BORRADOR_EXISTENTE, JSON.stringify(A_MEDIAS));
    const { raiz } = await montar(<Existente />);
    expect(textosDe(raiz)).toContain('Tienes un arriendo a medias');
    expect(await leerBorradorExistente('otra')).toBeNull();
    expect(mockLlavero.has(CLAVE_BORRADOR_EXISTENTE)).toBe(false);
  });

  it('lo escrito se guarda solo, y al salir antes de tiempo también', async () => {
    const { raiz } = await montar(<Existente />);
    await escribirEn(raiz, 'Nombre', 'Gloria');
    await act(async () => raiz.unmount());
    await espera();
    expect((await leerBorradorExistente('a1'))?.datos.nombre).toBe('Gloria');
  });

  it('un cruce con otro contrato vuelve al primer paso con el motivo; servidor viejo: todavía no está', async () => {
    mockLlavero.set(CLAVE_BORRADOR_EXISTENTE, JSON.stringify(A_MEDIAS));
    navegacion.reiniciar({ continuar: '1' });
    servidor.cuando(RUTA, fallo(409, 'TRASLAPE_DE_CONTRATOS', 'Se cruza.'));
    const { raiz } = await montar(<Existente />);
    await tocar(raiz, 'seguir-existente');
    await espera();
    expect(existe(raiz, 'existente-paso-1')).toBe(true);
    expect(campoDe(raiz, 'Nombre')?.props.value).toBe('Gloria Peña');

    servidor.cuando(RUTA, fallo(404, null, 'Cannot POST /contratos/existente'));
    await tocar(raiz, 'seguir-existente');
    await tocar(raiz, 'seguir-existente');
    await tocar(raiz, 'seguir-existente');
    await espera();
    expect(textosDe(raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
  });

  it('desde una unidad libre llega escogida, y se manda esa', async () => {
    servidor.cuando('GET /inmuebles', [
      inmuebleEjemplo({ id: 'n1', unidades: [unidadEjemplo({ id: 'u7', nombre: 'Apto 7' })] }),
    ]);
    navegacion.reiniciar({ unidadId: 'u7' });
    const { raiz } = await montar(<Existente />);
    expect(existe(raiz, 'unidad-u7')).toBe(true);
    expect(textosDe(raiz)).not.toContain('¿Cómo le dices al lugar?');
    await escribirEn(raiz, 'Nombre', 'Gloria Peña');
    await escribirEn(raiz, 'Celular', '3001234567');
    await tocar(raiz, 'seguir-existente');
    await llenarSegundo(raiz);
    await tocar(raiz, 'seguir-existente');
    await tocar(raiz, 'desde-ESTE');
    await tocar(raiz, 'seguir-existente');
    expect(servidor.hechas(RUTA)[0].cuerpo).toMatchObject({
      unidad_id: 'u7',
      cuentas_desde: '2026-10-01',
    });
    expect(servidor.hechas(RUTA)[0].cuerpo).not.toHaveProperty('lugar_nuevo');
  });

  it('Contratos pregunta primero si ya vive alguien ahí', async () => {
    const { raiz } = await montar(<Contratos />);
    await tocar(raiz, 'nuevo-contrato');
    expect(navegacion.push).toHaveBeenCalledWith('/contrato/ya-vive');
    const pregunta = await montar(<YaVive />);
    await tocar(pregunta.raiz, 'ya-vive');
    expect(navegacion.push).toHaveBeenCalledWith('/contrato/existente');
  });
});

describe('reglas del registro', () => {
  const contexto = { hoy: HOY_PRUEBAS, vivienda: true };
  const lleno = {
    ...DATOS_VACIOS,
    canonCentavos: 1,
    diaPago: '5',
    inicio: '2025-01-10',
    acuerdo: 'ESCRITO' as const,
  };
  it('la fecha final es obligatoria fuera de vivienda', () => {
    expect(erroresExistente(1, lleno, contexto)).toEqual({});
    expect(erroresExistente(1, lleno, { ...contexto, vivienda: false }).fin).toMatch(/hasta cuándo/);
    expect(erroresExistente(1, { ...lleno, fin: HOY_PRUEBAS }, contexto).fin).toBeTruthy();
  });
  it('si empezó este mes no ofrece «desde el inicio», y diciembre pasa de año', () => {
    expect(opcionesDesde('2026-10-01', HOY_PRUEBAS).map((o) => o.clave)).toEqual(['ENTRANTE', 'ESTE']);
    expect(desdeElegido({ desde: 'INICIO', inicio: '2026-10-01' }, HOY_PRUEBAS)).toBe('ESTE');
    expect(cuentasDesde({ desde: 'ENTRANTE', inicio: '' }, '2026-12-31')).toBe('2027-01-01');
  });
  it('el contrato escrito en foto se comparte como foto; lo demás, como PDF', () => {
    const doc = { tipo: 'CONTRATO_APORTADO' as const, version: 2 };
    expect(archivoDeDocumento('c1', doc, 'https://x/y/a.jpg?token=1.pdf')).toEqual({
      nombre: 'contrato-c1-v2.jpg',
      opciones: { mimeType: 'image/jpeg', uti: 'public.image' },
    });
    expect(archivoDeDocumento('c1', doc, 'https://x/y/a.pdf?token=1').opciones).toBeUndefined();
  });
});

const existente = (extra: object = {}) => ({
  ...contratoListaEjemplo({ fecha_inicio: '2023-03-15T00:00:00.000Z' }),
  inquilino: { id: 'q1', nombre: 'Gloria Peña', telefono: '3001234567', cedula: null },
  origen: 'YA_EXISTIA',
  acuerdo: 'ESCRITO',
  cuentas_desde: '2026-11-01T00:00:00.000Z',
  ...extra,
});
const saldo = (extra: object = {}) => ({
  inicial: 40_000_000,
  pagado: 0,
  pendiente: 40_000_000,
  en_desacuerdo: false,
  desacuerdo: null,
  ...extra,
});
const DESACUERDO = desacuerdoEjemplo({
  tipo: 'SALDO_NO_ES_ASI',
  abierto_por: 'INQUILINO',
  versiones: [],
});

describe('su contrato y el saldo de antes, para quien arrienda', () => {
  beforeEach(() => {
    navegacion.reiniciar({ id: 'c1' });
    servidor
      .cuando('GET /contratos/c1', existente())
      .cuando('GET /contratos/c1/documentos', [])
      .cuando('GET /contratos/c1/estado-cuenta', {
        estadoPago: 'al_dia',
        periodos: [],
        saldo_anterior: saldo(),
      })
      .cuando('GET /contratos/c1/saldo-anterior', () => saldo())
      .cuando('GET /pagos?contratoId=c1&estado=APROBADO', [])
      .cuando('GET /pagos?contratoId=c1&estado=PENDIENTE', [])
      .cuando('GET /pagos?contratoId=c1&estado=ANULADO', []);
  });

  it('dice que no tiene contrato de RentCheck, ofrece la cédula y lleva al saldo', async () => {
    const { raiz } = await montar(<DetalleContrato />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Los datos', 'Falta su cédula', 'Envíale su código']),
    );
    await tocar(raiz, 'agregar-cedula');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]/corregir',
      params: { id: 'c1' },
    });
    const datos = await montar(<Documentos />);
    expect(textosDe(datos.raiz)).toEqual(
      expect.arrayContaining(['Los datos', 'Registrado, sin contrato de RentCheck']),
    );
    // Lo que debía de antes se lee con sus pagos.
    const cuenta = await montar(<EstadoCuenta />);
    expect(textosDe(cuenta.raiz)).toContain('Faltan $400.000');
    await tocar(cuenta.raiz, 'saldo-de-antes');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/saldo',
      params: { id: 'c1' },
    });
  });

  it('sin saldo anotado y sin haber entrado, en sus pagos se puede decir que debía de antes', async () => {
    const CUENTA = 'GET /contratos/c1/estado-cuenta';
    servidor.cuando(CUENTA, { estadoPago: 'al_dia', periodos: [], saldo_anterior: null });
    const { raiz } = await montar(<EstadoCuenta />);
    expect(textosDe(raiz)).toContain('¿Te debía algo de antes?');
    await tocar(raiz, 'cuentas-desde');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]/saldo',
      params: { id: 'c1' },
    });
    servidor.cuando('GET /contratos/c1', existente({ vinculado: true }));
    const dentro = await montar(<EstadoCuenta />);
    expect(existe(dentro.raiz, 'cuentas-desde')).toBe(false);
  });

  it('un contrato de RentCheck sigue como siempre', async () => {
    servidor.cuando('GET /contratos/c1', existente({ origen: undefined }));
    const { raiz } = await montar(<DetalleContrato />);
    expect(textosDe(raiz)).toContain('Leer o enviar');
    expect(existe(raiz, 'agregar-cedula')).toBe(false);
  });

  it('sus documentos: sube el escrito y no ofrece generar', async () => {
    const SUBIR = 'POST /contratos/c1/contrato-aportado';
    servidor.cuando(SUBIR, { id: 'd1', tipo: 'CONTRATO_APORTADO', version: 1 });
    const { raiz } = await montar(<Documentos />);
    expect(textosDe(raiz)).toContain('Sube el contrato que ya tienen');
    expect(textosDe(raiz)).not.toContain('¿Falta un documento? Generar');
    expect(textosDe(raiz).join('|')).not.toContain('plantilla');
    await ponerArchivo(raiz);
    await tocar(raiz, 'guardar-contrato-escrito');
    await espera();
    expect(servidor.hechas(SUBIR)).toHaveLength(1);
    expect(textosDe(raiz)).toContain('Quedó guardado. Si falta otra hoja, agrégala.');
  });

  it('corregir a la persona no exige la cédula que nunca tuvo', async () => {
    servidor.cuando('PATCH /contratos/c1/inquilino', { documento: null, codigo_acceso: null });
    const { raiz } = await montar(<Corregir />);
    expect(textosDe(raiz)).toContain('Cédula');
    await cambiar(raiz, 'Celular');
    await escribirEn(raiz, 'Celular', '3009998877');
    await pulsar(raiz, 'Guardar');
    await espera();
    expect(servidor.hechas('PATCH /contratos/c1/inquilino')[0].cuerpo).toEqual({
      telefono: '3009998877',
    });
    expect(textosDe(raiz)).toContain('Quedó corregido. El acuerdo que tienen sigue igual.');
  });

  it('sin meses todavía, la cuenta muestra el saldo y desde cuándo va', async () => {
    const { raiz } = await montar(<EstadoCuenta />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Saldo de antes', 'Las cuentas van desde noviembre.']),
    );
  });

  it('se corrige mientras no haya pagos ni haya entrado', async () => {
    const PATCH = 'PATCH /contratos/c1/saldo-anterior';
    servidor.cuando(PATCH, existente());
    navegacion.reiniciar({ id: 'c1', corregir: '1' });
    const { raiz } = await montar(<SaldoArrendador />);
    expect(textosDe(raiz)).toContain('Desde noviembre de 2026');
    await tocar(raiz, 'desde-ESTE');
    await tocar(raiz, 'debe-NO');
    await pulsar(raiz, 'Guardar');
    expect(servidor.hechas(PATCH)[0].cuerpo).toEqual({
      saldo_anterior_centavos: 0,
      cuentas_desde: '2026-10-01',
    });
  });

  it('con un abono ya no ofrece corregir; se ve el abono y se puede anotar otro', async () => {
    servidor
      .cuando('GET /contratos/c1/saldo-anterior', saldo({ pagado: 10_000_000, pendiente: 30_000_000 }))
      .cuando('GET /pagos?contratoId=c1&estado=APROBADO', [
        pagoEjemplo('p1', {
          concepto: 'SALDO_ANTERIOR',
          estado: 'APROBADO',
          situacion: 'CONFIRMADO',
          monto_centavos: 10_000_000,
        }),
        pagoEjemplo('p2', { estado: 'APROBADO', situacion: 'CONFIRMADO' }),
      ]);
    const { raiz } = await montar(<SaldoArrendador />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        '$300.000',
        'Eran $400.000. Van abonados $100.000. Va aparte de los meses.',
      ]),
    );
    expect(existe(raiz, 'abono-p1')).toBe(true);
    expect(existe(raiz, 'abono-p2')).toBe(false);
    expect(existe(raiz, 'corregir-saldo')).toBe(false);
    await tocar(raiz, 'anotar-abono');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/me-pago',
      params: { contratoId: 'c1' },
    });
  });

  it('si no coinciden, muestra las dos versiones y cede corrigiendo el valor', async () => {
    const RESOLVER = 'POST /contratos/c1/saldo-anterior/desacuerdo/resolver';
    servidor
      .cuando('GET /contratos/c1', existente({ vinculado: true }))
      .cuando('GET /contratos/c1/saldo-anterior', saldo({ en_desacuerdo: true, desacuerdo: DESACUERDO }))
      .cuando(RESOLVER, saldo({ inicial: 20_000_000, pendiente: 20_000_000 }));
    const { raiz } = await montar(<SaldoArrendador />);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Tú dices', 'Gloria dice']));
    await tocar(raiz, 'aclarar-corregir');
    await ponerDinero(raiz, 'Saldo de antes', 20_000_000);
    await tocar(raiz, 'confirmar-corregir-saldo');
    expect(servidor.hechas(RESOLVER)[0].cuerpo).toEqual({ saldo_anterior_centavos: 20_000_000 });
  });
});

describe('el saldo de antes, para quien vive ahí', () => {
  beforeEach(() => {
    navegacion.reiniciar({ id: 'c1' });
    servidor
      .cuando('GET /inquilino/contratos', [
        {
          id: 'c1',
          estado: 'ACTIVO',
          fecha_inicio: '2023-03-15T00:00:00.000Z',
          fecha_fin: '2027-03-14T00:00:00.000Z',
          unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
          inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
          estado_pago: 'al_dia',
        },
      ])
      .cuando('GET /inquilino/contratos/c1', {
        contratoId: 'c1',
        estado: 'ACTIVO',
        fecha_inicio: '2023-03-15T00:00:00.000Z',
        datos_recaudo: 'Cuenta de ahorros 123',
        origen: 'YA_EXISTIA',
        arrendador: { nombre: 'Marta Ríos', telefono: '3109876543' },
      })
      .cuando('GET /inquilino/contratos/c1/saldo-anterior', () => saldo())
      .cuando('GET /inquilino/contratos/c1/recibos', [])
      .cuando('GET /inquilino/contratos/c1/panel', { contrato_id: 'c1', estado: 'ACTIVO' })
      .cuando('GET /inquilino/contratos/c1/estado-cuenta', {
        estadoPago: 'al_dia',
        periodos: [],
        saldo_anterior: saldo(),
      })
      .cuando('GET /pagos/mios?contratoId=c1', []);
  });

  it('en Mis pagos hay una fila que lleva al saldo, aunque no haya meses', async () => {
    const { raiz } = await montar(<MisPagos />, inquilino);
    await tocar(raiz, 'saldo-de-antes');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/mi-contrato/[id]/saldo',
      params: { id: 'c1' },
    });
  });

  it('puede decir que no es así, y ceder después', async () => {
    const ABRIR = 'POST /inquilino/contratos/c1/saldo-anterior/desacuerdo';
    servidor.cuando(ABRIR, saldo({ en_desacuerdo: true, desacuerdo: DESACUERDO }));
    const { raiz } = await montar(<SaldoInquilino />, inquilino);
    await tocar(raiz, 'no-es-asi');
    await escribirEn(raiz, 'Cuenta qué pasó (opcional)', 'Eran 200');
    servidor.cuando(
      'GET /inquilino/contratos/c1/saldo-anterior',
      saldo({ en_desacuerdo: true, desacuerdo: DESACUERDO }),
    );
    await tocar(raiz, 'confirmar-contar');
    await espera();
    expect(servidor.hechas(ABRIR)[0].cuerpo).toEqual({ texto: 'Eran 200' });
    expect(existe(raiz, 'no-es-asi')).toBe(false);
    const CEDER = `${ABRIR}/resolver`;
    servidor.cuando(CEDER, saldo());
    await tocar(raiz, 'aclarar-ceder');
    await tocar(raiz, 'confirmar-aprobar');
    expect(servidor.hechas(CEDER)).toHaveLength(1);
  });

  it('abona por transferencia con comprobante, sin mes y sin pasar de lo que falta', async () => {
    servidor.cuando(
      'POST /pagos',
      pagoEjemplo('p7', { concepto: 'SALDO_ANTERIOR', medio: 'TRANSFERENCIA' }),
    );
    const { raiz } = await montar(<Abonar />, inquilino);
    await ponerDinero(raiz, '¿Cuánto abonaste?', 50_000_000);
    await tocar(raiz, 'enviar-abono');
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Es más de lo que falta.', 'Pon la foto o el PDF del comprobante.']),
    );
    await ponerDinero(raiz, '¿Cuánto abonaste?', 10_000_000);
    await ponerArchivo(raiz);
    await tocar(raiz, 'enviar-abono');
    await espera();
    const [llamada] = servidor.hechas('POST /pagos');
    expect(llamada.cuerpo).toMatchObject({
      contratoId: 'c1',
      monto_centavos: '10000000',
      concepto: 'SALDO_ANTERIOR',
      medio: 'TRANSFERENCIA',
    });
    expect(llamada.cuerpo).not.toHaveProperty('periodo');
    expect(textosDe(raiz)).toContain('Listo, ya lo enviaste');
  });

  it('en efectivo no pide foto y queda por confirmar', async () => {
    servidor.cuando('POST /pagos', pagoEjemplo('p8', { concepto: 'SALDO_ANTERIOR', medio: 'EFECTIVO' }));
    const { raiz } = await montar(<Abonar />, inquilino);
    await tocar(raiz, 'medio-EFECTIVO');
    await tocar(raiz, 'enviar-abono');
    await espera();
    expect(textosDe(raiz)).toContain('Falta que Marta confirme');
  });

  it('la alerta de un desacuerdo del saldo abre el saldo, en los dos roles', () => {
    const recurso = { tipo: 'CONTRATO' as const, id: 'c1', contrato_id: 'c1' };
    expect(destinoDeAlerta(recurso as never, 'inquilino', 'DESACUERDO_ABIERTO')).toEqual({
      pathname: '/mi-contrato/[id]/saldo',
      params: { id: 'c1' },
    });
    expect(destinoDeAlerta(recurso as never, 'arrendador', 'DESACUERDO_ABIERTO')).toEqual({
      pathname: '/contrato/[id]/saldo',
      params: { id: 'c1' },
    });
  });
});
