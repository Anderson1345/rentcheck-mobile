import type { AnuncioPropio, FaltaParaPublicar } from '../../api/anuncios';
import { ErrorApi } from '../../api/cliente';
import type { AnuncioPublico } from '../../api/portal';
import { armarCuerpoCrear, camposCambiados } from '../../inmuebles/esquemas';
import { camposCambiadosPerfil } from '../../perfil/esquemas';
import { sumaTodo } from '../../portal/anuncio';
import { destinoDeFalta, dibujoDeFalta, loQueYaEsta, respuestasDeFicha, tituloDeFalta } from '../faltan';
import { esBogota, LOCALIDADES } from '../localidades';
import {
  comoVaElAnuncio,
  conEnlace,
  enlaceDelAnuncio,
  erroresDeTexto,
  mensajeParaCompartir,
  textoPublicado,
  tituloDelLetrero,
  zonaEnTexto,
} from '../textos';

const anuncio = (extra: Partial<AnuncioPropio> = {}) =>
  ({
    situacion: 'VISIBLE',
    se_ve: true,
    no_se_ve_por: [],
    preguntaron: 0,
    esperan_respuesta: 0,
    motivo_cierre: null,
    ...extra,
  }) as AnuncioPropio;

it.each<[Partial<AnuncioPropio>, string]>([
  [{}, 'Publicado'],
  [{ preguntaron: 3 }, 'Publicado. 3 personas preguntaron'],
  [{ preguntaron: 3, esperan_respuesta: 1 }, 'Publicado. 1 persona espera tu respuesta'],
  [{ situacion: 'PAUSADO', se_ve: false, preguntaron: 1 }, 'En pausa. 1 persona preguntó'],
  [{ situacion: 'POR_CONFIRMAR', se_ve: false, esperan_respuesta: 2 }, '¿Sigue libre? 2 personas esperan tu respuesta'],
  [{ se_ve: false, no_se_ve_por: ['FICHA_INCOMPLETA'] }, 'Nadie lo ve: falta un dato del lugar'],
  [{ situacion: 'CERRADO', se_ve: false, motivo_cierre: 'SE_ARRENDO', preguntaron: 4 }, 'Ya se arrendó'],
  [{ situacion: 'OTRA' as never, se_ve: false }, 'Mira cómo va'],
])('cómo va: %j', (extra, texto) => {
  expect(comoVaElAnuncio(anuncio(extra)).texto).toBe(texto);
});

it('cada cosa que falta lleva a su campo; una que no se conoce, a la ficha', () => {
  const donde = { inmuebleId: 'i1', unidadId: 'u1', uso: 'RESIDENCIAL' as const };
  const a = (falta: string, uso: 'RESIDENCIAL' | 'COMERCIAL' = 'RESIDENCIAL') => {
    const { pathname, params } = destinoDeFalta(falta, { ...donde, uso }) as unknown as {
      pathname: string;
      params: Record<string, string>;
    };
    return `${pathname.split('/').at(-1)}${params.campo ? `:${params.campo}` : ''}`;
  };
  const destinos: Record<FaltaParaPublicar, string> = {
    metros_cuadrados: 'editar',
    numero_habitaciones: 'editar',
    numero_banos: 'editar',
    ocupantes_maximos: 'editar',
    acepta_mascotas: 'ficha:acepta_mascotas',
    piso: 'ficha:piso',
    amoblado: 'ficha:amoblado',
    parqueadero: 'ficha:parqueadero',
    administracion: 'ficha:administracion',
    administracion_centavos: 'ficha:administracion_centavos',
    servicios_incluidos: 'ficha:servicios_incluidos',
    servicios_estimado_centavos: 'ficha:servicios_estimado_centavos',
    respaldo_pedido: 'ficha:respaldo_pedido',
    disponible_desde: 'ficha:disponible_desde',
    fotos: 'fotos',
    foto_para_mostrar: 'fotos',
    canon_base_centavos: 'editar:canon',
    matricula_arrendador: 'perfil:matricula',
  };
  for (const [falta, destino] of Object.entries(destinos)) expect([falta, a(falta)]).toEqual([falta, destino]);
  // Un local responde el área en la ficha: en Datos no se pregunta.
  expect(a('metros_cuadrados', 'COMERCIAL')).toBe('ficha:metros_cuadrados');
  expect(a('algo_nuevo')).toBe('ficha:algo_nuevo');
  expect(dibujoDeFalta('algo_nuevo')).toBe('regla');
  expect(respuestasDeFicha(Object.keys(destinos))).toBe(14);
  expect([0, 1, 5].map(tituloDeFalta)).toEqual(['Ya está todo', 'Te falta 1 dato', 'Te faltan 5 datos']);
});

const previa = (extra: Partial<AnuncioPublico> = {}): AnuncioPublico => ({
  codigo: '',
  titulo: 'Apartamento',
  descripcion: null,
  tipo: 'APARTAMENTO',
  ciudad: 'Bogotá',
  localidad: null,
  barrio: null,
  fotos: [],
  metros_cuadrados: null,
  numero_habitaciones: null,
  numero_banos: null,
  piso: null,
  ascensor: null,
  acepta_mascotas: null,
  amoblado: null,
  parqueadero: null,
  administracion: null,
  servicios_incluidos: null,
  respaldo_pedido: null,
  libre_desde: null,
  al_mes: { total_centavos: 0, renglones: [{ concepto: 'ARRIENDO', valor_centavos: 0, incluido: false, origen: 'DECLARADO' }] },
  arrienda: 'Rosalba',
  ...extra,
});

it('lo que ya salió de la ficha: solo lo respondido, y un «No» es una respuesta', () => {
  expect(loQueYaEsta(previa(), { fotos_que_no_salen: [] })).toEqual([]);
  const foto = { url: 'u', miniatura_url: null };
  expect(
    loQueYaEsta(
      previa({
        fotos: [foto, foto],
        metros_cuadrados: 42.5,
        numero_habitaciones: 1,
        acepta_mascotas: false,
        parqueadero: 'NO_TIENE',
        administracion: 'NO_HAY',
        servicios_incluidos: true,
        respaldo_pedido: 'POLIZA',
        libre_desde: '2027-03-01',
      }),
      {
        fotos_que_no_salen: [
          { id: 'f3', espacio: 'Sala', razon: 'ESCONDIDA' },
          { id: 'f1', espacio: 'Sala', razon: 'CON_UBICACION' },
        ],
      },
    ),
  ).toEqual([
    '2 fotos, y 1 que no sale',
    '42,5 m², 1 habitación',
    'Sin administración',
    'Servicios incluidos',
    'Mascotas y parqueadero',
    'Póliza',
    'Libre desde el 1 de marzo de 2027',
  ]);
});

it('«con todo» solo cuando el total ya trae todo', () => {
  const con = (...conceptos: ('ARRIENDO' | 'ADMINISTRACION' | 'SERVICIOS')[]) => ({
    total_centavos: 1,
    renglones: conceptos.map((concepto) => ({ concepto, valor_centavos: 1, incluido: false, origen: 'DECLARADO' as const })),
  });
  expect(sumaTodo(previa({ al_mes: con('ARRIENDO', 'ADMINISTRACION') }))).toBe(false);
  expect(sumaTodo(previa({ al_mes: con('ARRIENDO', 'ADMINISTRACION', 'SERVICIOS') }))).toBe(true);
  // A un parqueadero no se le preguntan los servicios.
  expect(sumaTodo(previa({ tipo: 'PARQUEADERO', al_mes: con('ARRIENDO', 'ADMINISTRACION') }))).toBe(true);
});

it('TEXTO_CON_DATOS dice qué quitar en cada campo; lo que no se entiende no se inventa', () => {
  const error = (detalles: unknown, codigo = 'TEXTO_CON_DATOS') => new ErrorApi({ status: 400, codigo, mensaje: 'x', detalles });
  expect(
    erroresDeTexto(error({ campos: [{ campo: 'titulo', trae: ['CELULAR', 'DIRECCION'] }, { campo: 'descripcion', trae: ['NUEVO'] }] })),
  ).toEqual({
    titulo: expect.stringMatching(/^Quita el celular y la dirección\./),
    descripcion: expect.stringMatching(/^Quita los datos de contacto\./),
  });
  expect(erroresDeTexto(error(undefined))).toBeNull();
  expect(erroresDeTexto(error({ campos: [{ campo: 'otro', trae: [] }] }))).toBeNull();
  expect(erroresDeTexto(error({ campos: [] }, 'VALIDACION'))).toBeNull();
  expect(erroresDeTexto(new Error('x'))).toBeNull();
});

it('compartir: el enlace es el de la página pública y el mensaje dice desde cuándo', () => {
  const antes = process.env.EXPO_PUBLIC_API_URL;
  process.env.EXPO_PUBLIC_API_URL = 'https://api.ejemplo.test/';
  expect(enlaceDelAnuncio('K7M2QX9A')).toBe('https://api.ejemplo.test/a/K7M2QX9A');
  process.env.EXPO_PUBLIC_API_URL = antes;
  expect(mensajeParaCompartir(previa({ tipo: 'CASA', libre_desde: '2027-01-01' }))).toBe(
    'Arriendo esta casa desde el 1 de enero de 2027. Aquí están las fotos y cuánto se paga al mes.',
  );
  expect(conEnlace('  ', 'https://x/a/1')).toBe('https://x/a/1');
  expect(tituloDelLetrero(previa({ titulo: 'Con buena luz', numero_habitaciones: 1 }))).toBe('Apartamento de 1 habitación');
  expect(tituloDelLetrero(previa({ tipo: 'LOCAL', numero_habitaciones: 2 }))).toBe('Local');
  expect(zonaEnTexto({ barrio: 'Suba', localidad: 'Suba', ciudad: 'Bogotá' })).toBe('Suba, Bogotá');
  // Las 11 de la noche en Bogotá ya son el día siguiente en UTC.
  expect(textoPublicado('2027-01-03T04:00:00.000Z', '2027-01-02')).toBe('Publicado hoy');
  expect(textoPublicado('2027-01-01T15:00:00.000Z', '2027-01-02')).toBe('Publicado el 1 de enero de 2027');
});

describe('el barrio y la localidad', () => {
  const base = {
    direccion: 'Calle 1 # 2-3',
    ciudad: 'Bogotá',
    matricula_inmobiliaria: '50C-1',
    estrato: 3,
    avaluoCentavos: null,
    avaluoAnio: '',
  };
  it('Bogotá se reconoce como la escriba cada quien', () => {
    expect(['Bogotá', ' bogota ', 'Bogotá D.C.', 'BOGOTÁ, D. C.'].map(esBogota)).toEqual([true, true, true, true]);
    expect(['Tunja', 'Bogotá del mar', ''].map(esBogota)).toEqual([false, false, false]);
    expect(LOCALIDADES).toHaveLength(20);
  });
  it('sin preguntarlos no viajan', () => {
    expect(armarCuerpoCrear({ ...base, uso_unidad_principal: 'RESIDENCIAL' })).not.toHaveProperty('barrio');
    expect(camposCambiados(base, { ...base, ciudad: 'Tunja' })).toEqual({ ciudad: 'Tunja' });
  });
  it('al crear, la localidad va solo en Bogotá; al salir de Bogotá, se borra', () => {
    const con = { ...base, barrio: 'Niza', localidad: 'Suba' };
    expect(armarCuerpoCrear({ ...con, uso_unidad_principal: 'RESIDENCIAL' })).toMatchObject({ barrio: 'Niza', localidad: 'Suba' });
    expect(armarCuerpoCrear({ ...con, ciudad: 'Tunja', uso_unidad_principal: 'RESIDENCIAL' })).not.toHaveProperty('localidad');
    expect(camposCambiados(con, { ...con, ciudad: 'Tunja' })).toEqual({ ciudad: 'Tunja', localidad: null });
    expect(camposCambiados(con, { ...con, barrio: '' })).toEqual({ barrio: null });
    // Otra ciudad que ya tenía una no la pierde por cambiar otra cosa.
    const tunja = { ...con, ciudad: 'Tunja', localidad: 'Centro' };
    expect(camposCambiados(tunja, { ...tunja, estrato: 2 })).toEqual({ estrato: 2 });
  });
});

it('la matrícula de arrendador: solo si cambió, y vacía la borra', () => {
  const p = { nombre: 'Ana', telefono: '300', cedula: '12345' };
  expect(camposCambiadosPerfil(p, { ...p, matricula_arrendador: '' })).toEqual({});
  expect(camposCambiadosPerfil(p, { ...p, matricula_arrendador: ' 2027-1 ' })).toEqual({ matricula_arrendador: '2027-1' });
  expect(camposCambiadosPerfil({ ...p, matricula_arrendador: '2027-1' }, { ...p, matricula_arrendador: ' ' })).toEqual({
    matricula_arrendador: null,
  });
});
