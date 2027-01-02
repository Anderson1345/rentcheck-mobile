// Cliente de la API de RentCheck: fetch con tiempo de espera y errores tipados.
// Un 401 fuera de /auth/* cierra la sesión (no hay refresh token hasta B0.6-B).
//
// Con el servidor dormido (ver conexion.ts) una sola petición pregunta y las demás esperan. Lo que tropieza se vuelve a
// enviar solo si no puede duplicar nada: las lecturas siempre; las escrituras y subidas, únicamente con el 429 del
// borde de Render, que las rechaza antes de llegar al servidor. Con 502, 503, 504, tiempo agotado o red cortada no se
// sabe si llegaron: se dice, y decide la persona.

import * as FileSystem from 'expo-file-system/legacy';

import { type Conexion, conexionDeLaApp, FallaDeRed } from './conexion';
import { armarFormulario, type FormularioArmado, type ParteDeFormulario } from './multipart';
import {
  MENSAJE_FOTO_GRANDE,
  MENSAJE_FOTO_ILEGIBLE,
  TAMANO_MAXIMO_FOTO_BYTES,
} from './mensajesArchivo';

/** Render gratis duerme: la petición que lo despierta puede tardar ~60 s. */
export const TIMEOUT_PRIMERA_PETICION_MS = 60_000;
export const TIMEOUT_PETICION_MS = 20_000;
/** Subir un archivo (foto) por una red móvil lenta puede tardar: 60 s, haya o no despertado el servidor. */
export const TIMEOUT_SUBIDA_MS = 60_000;
/** Un video (hasta 20 MB) por una red móvil lenta: 180 s. Solo lo pide quien sube un video. */
export const TIMEOUT_SUBIDA_VIDEO_MS = 180_000;
/** El expediente trae fotos y papeles de todo el arriendo: el servidor lo arma al pedirlo. */
export const TIMEOUT_EXPEDIENTE_MS = 180_000;
/** Peticiones a la vez; las demás hacen fila. Las subidas no cuentan. */
export const MAXIMO_A_LA_VEZ = 6;
/** Veces que se vuelve a enviar lo mismo si el servidor va y viene: no se le insiste a uno que se está cayendo. */
const MAXIMO_REENVIOS = 3;
/** Pregunta si ya despertó: es pública y no toca datos de nadie. */
const RUTA_PARA_DESPERTAR = '/legal/politica/version';
/** Lo que contesta el borde de Render cuando el servidor duerme, arranca o se cae. */
const ESTADOS_DEL_BORDE: readonly number[] = [429, 502, 503, 504];

class ErrorRentCheck extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = new.target.name;
  }
}

/** El servidor respondió con un error. `codigo` y `mensaje` salen del cuerpo `{ statusCode, codigo, mensaje, detalles?, message }`. */
export class ErrorApi extends ErrorRentCheck {
  readonly status: number;
  readonly codigo: string | null;
  readonly mensaje: string;
  readonly detalles?: unknown;

  constructor(datos: {
    status: number;
    codigo: string | null;
    mensaje: string;
    detalles?: unknown;
  }) {
    super(datos.mensaje || `Error ${datos.status}`);
    this.status = datos.status;
    this.codigo = datos.codigo;
    this.mensaje = datos.mensaje;
    this.detalles = datos.detalles;
  }
}

const LARGO_MAXIMO_CAUSA = 120;

/**
 * Texto del error original para el "detalle técnico": sin URLs, tokens ni rutas de archivos del
 * teléfono o de Windows, y recortado a 120 caracteres. Nunca debe filtrar datos sensibles.
 */
export function sanearCausa(causa: unknown): string | undefined {
  let texto: string;
  if (causa instanceof Error) texto = `${causa.name}: ${causa.message}`;
  else if (typeof causa === 'string') texto = causa;
  else return undefined;

  texto = texto
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S*/gi, '[url]')
    .replace(/\bBearer\s+\S+/gi, '[token]')
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token]')
    .replace(/\b[a-z]:\\\S*/gi, '[ruta]')
    .replace(/(^|[\s(:'"])(?:\/[\w.@-]+){2,}\/?/g, '$1[ruta]')
    .replace(/\s+/g, ' ')
    .trim();
  return texto === '' ? undefined : texto.slice(0, LARGO_MAXIMO_CAUSA);
}

/** El servidor no respondió dentro del tiempo permitido. */
export class ErrorTimeout extends ErrorRentCheck {
  /** Nombre y mensaje del error original, saneados (ver sanearCausa). */
  readonly causa?: string;

  constructor(causaCruda?: unknown) {
    super('El servidor no respondió a tiempo.');
    this.causa = sanearCausa(causaCruda);
  }
}

/** La petición no llegó al servidor (sin red, sin DNS, conexión cortada, fallo del cargador nativo). */
export class ErrorSinConexion extends ErrorRentCheck {
  /** Nombre y mensaje del error original, saneados (ver sanearCausa). */
  readonly causa?: string;

  constructor(causaCruda?: unknown) {
    super('No hay conexión con el servidor.');
    this.causa = sanearCausa(causaCruda);
  }
}

/**
 * No contestó el servidor sino el borde de Render, que lo está despertando (o se cansó de esperarlo). `status` es lo
 * que dijo el borde; null si se acabó la espera sin que contestara nadie.
 */
export class ErrorDespertando extends ErrorRentCheck {
  readonly status: number | null;
  /** ¿Pudo haber llegado al servidor? Con el 429 del borde, o si nunca salió, no. */
  readonly pudoLlegar: boolean;

  constructor(datos: { status: number | null; pudoLlegar: boolean }) {
    super('El servidor está despertando.');
    this.status = datos.status;
    this.pudoLlegar = datos.pudoLlegar;
  }
}

/** Nadie del servidor contestó: es de conexión y nunca lo explica un bloque de la pantalla por su cuenta. */
export function esFallaDeConexion(error: unknown): boolean {
  return (
    error instanceof ErrorDespertando ||
    error instanceof ErrorTimeout ||
    error instanceof ErrorSinConexion
  );
}

/** No se sabe si una escritura quedó: hay que mirar antes de repetirla. */
export function pudoLlegar(error: unknown): boolean {
  return error instanceof ErrorDespertando ? error.pudoLlegar : esFallaDeConexion(error);
}

/**
 * El archivo elegido no se puede subir (no se lee o pasa del límite, 10 MB por defecto): se detecta
 * antes de subirlo. `mensaje` permite un texto propio (p. ej. un adjunto de 20 MB que puede ser video).
 */
export class ErrorArchivo extends ErrorRentCheck {
  readonly motivo: 'ilegible' | 'grande';

  constructor(motivo: 'ilegible' | 'grande', mensaje?: string) {
    super(mensaje ?? (motivo === 'ilegible' ? MENSAJE_FOTO_ILEGIBLE : MENSAJE_FOTO_GRANDE));
    this.motivo = motivo;
  }
}

/** La persona canceló el envío. No es un error de red ni un tiempo agotado. */
export class ErrorCancelado extends ErrorRentCheck {
  constructor() {
    super('Envío cancelado');
  }
}

export type ProveedorToken = () => string | null | Promise<string | null>;

// Punto de inyección del token: lo conecta el layout raíz con el controlador de sesión (el token
// vive solo en expo-secure-store). Sin sesión devuelve null.
let proveedorToken: ProveedorToken = () => null;

export function establecerProveedorToken(proveedor: ProveedorToken): void {
  proveedorToken = proveedor;
}

// Punto de inyección del manejo global de 401 (lo conecta SesionProvider).
let manejador401: (tokenEnviado: string) => void = () => undefined;

export function establecerManejador401(manejador: (tokenEnviado: string) => void): void {
  manejador401 = manejador;
}

/** Respuesta del cargador nativo: estado HTTP y cuerpo en texto. */
export interface RespuestaSubida {
  status: number;
  body: string;
}

/**
 * Sube el archivo con multipart. `registrarCancelacion` entrega la función que aborta la subida
 * (el cliente la llama al agotarse el tiempo).
 */
export type SubirImpl = (
  url: string,
  uri: string,
  opciones: FileSystem.FileSystemUploadOptions,
  registrarCancelacion?: (cancelar: () => Promise<void>) => void,
  alProgreso?: (enviados: number, totales: number) => void,
) => Promise<RespuestaSubida>;

export type InfoArchivoImpl = (uri: string) => Promise<{ exists: boolean; size?: number }>;

/** Cargador nativo de Expo: lee el archivo por su URI y arma el multipart, sin pasar por fetch. */
const subirNativo: SubirImpl = async (url, uri, opciones, registrarCancelacion, alProgreso) => {
  // Sin progreso, el cargador se crea sin callback (como antes).
  const tarea = alProgreso
    ? FileSystem.createUploadTask(url, uri, opciones, (datos) =>
        alProgreso(datos.totalBytesSent, datos.totalBytesExpectedToSend),
      )
    : FileSystem.createUploadTask(url, uri, opciones);
  registrarCancelacion?.(() => tarea.cancelAsync());
  const respuesta = await tarea.uploadAsync();
  if (!respuesta) throw new Error('Subida cancelada');
  return respuesta;
};

const infoNativa: InfoArchivoImpl = async (uri) => {
  const info = await FileSystem.getInfoAsync(uri);
  return info.exists ? { exists: true, size: info.size } : { exists: false };
};

/** Baja un archivo con cabeceras propias; por defecto el nativo de expo-file-system. */
export type DescargarImpl = (
  url: string,
  destino: string,
  opciones: { headers: Record<string, string>; senal?: AbortSignal },
) => Promise<{ status: number; uri: string }>;

/** Opciones de una descarga. Sin ninguna: un PDF, 60 s y se puede repetir sola si el servidor estaba dormido. */
export interface OpcionesDescargaApi {
  tiempo?: number;
  /** Para que la persona la cancele: corta la descarga y lanza ErrorCancelado. */
  senal?: AbortSignal;
  /** Cada pedido cuenta para un límite: no se repite sola si no se sabe si llegó. */
  unaVez?: boolean;
  /** El tipo de archivo, si no es un PDF. */
  acepta?: string;
}

/** Con señal, la descarga del teléfono se puede cortar. */
async function descargarDelTelefono(
  url: string,
  destino: string,
  { headers, senal }: { headers: Record<string, string>; senal?: AbortSignal },
): Promise<{ status: number; uri: string }> {
  if (!senal) return FileSystem.downloadAsync(url, destino, { headers });
  const tarea = FileSystem.createDownloadResumable(url, destino, { headers });
  const cortar = () => void tarea.cancelAsync().catch(() => undefined);
  senal.addEventListener('abort', cortar);
  try {
    const bajado = await tarea.downloadAsync();
    if (!bajado) throw new ErrorCancelado();
    return bajado;
  } finally {
    senal.removeEventListener('abort', cortar);
  }
}

export interface OpcionesCliente {
  /** Por defecto, EXPO_PUBLIC_API_URL. */
  baseUrl?: string;
  fetchImpl?: (url: string, init?: RequestInit) => Promise<Response>;
  obtenerToken?: ProveedorToken;
  /** Si el servidor está despierto; por defecto, la de toda la app. */
  conexion?: Conexion;
  /** Se llama ante un 401 de un endpoint que no es de acceso, con el token que se envió. */
  alRecibir401?: (tokenEnviado: string) => void;
  /** Cargador de archivos; por defecto el nativo de expo-file-system. Se inyecta en las pruebas. */
  subirImpl?: SubirImpl;
  /** Lee existencia y tamaño de un archivo local; por defecto getInfoAsync. */
  infoImpl?: InfoArchivoImpl;
  descargarImpl?: DescargarImpl;
  /** Junta dos archivos en un solo cuerpo; por defecto, en un archivo del teléfono. */
  armarImpl?: typeof armarFormulario;
}

type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Archivo local a subir. En React Native el FormData acepta { uri, name, type } en lugar de un Blob. */
export interface ArchivoSubida {
  uri: string;
  name: string;
  type: string;
}

/** Opciones por petición. `tiempo`: plazo propio en ms (p. ej. crear un contrato genera el PDF). */
export interface OpcionesPeticion {
  tiempo?: number;
  /** Cabeceras extra (p. ej. Idempotency-Key). Authorization, Accept y Content-Type no se pisan. */
  encabezados?: Record<string, string>;
}

/**
 * Opciones de una subida. Sin ninguna, el comportamiento es el de siempre: 10 MB y 60 s.
 * Authorization y Accept no se pisan.
 */
export interface OpcionesSubida {
  /** Cabeceras extra (p. ej. Idempotency-Key). */
  encabezados?: Record<string, string>;
  /** Tamaño máximo local en bytes (por defecto 10 MB). El servidor tiene la última palabra. */
  tamanoMaximo?: number;
  /** Textos propios de los errores de archivo (por defecto, los de foto). */
  mensajes?: { grande?: string; ilegible?: string };
  /** Plazo de la subida en ms (por defecto 60 s; un video usa TIMEOUT_SUBIDA_VIDEO_MS). */
  tiempo?: number;
  /** Bytes enviados y totales, a medida que avanza la subida con archivo. */
  alProgreso?: (enviados: number, totales: number) => void;
  /** Para que la persona cancele el envío: aborta la subida y lanza ErrorCancelado. */
  senal?: AbortSignal;
  /** Otro archivo en el mismo envío (la miniatura de una foto). Si no se puede armar, el principal se sube sin él. */
  otro?: ParteDeFormulario;
}

/** Una respuesta 2xx con su estado HTTP (p. ej. 201 "se creó" frente a 200 "ya existía"). */
export interface RespuestaConEstado<T> {
  status: number;
  cuerpo: T;
}

export interface ClienteApi {
  solicitar<T = unknown>(
    metodo: Metodo,
    ruta: string,
    cuerpo?: unknown,
    opciones?: OpcionesPeticion,
  ): Promise<T>;
  /** Igual que `solicitar`, pero devuelve también el estado HTTP (el cuerpo no cambia). */
  solicitarConEstado<T = unknown>(
    metodo: Metodo,
    ruta: string,
    cuerpo?: unknown,
    opciones?: OpcionesPeticion,
  ): Promise<RespuestaConEstado<T>>;
  /**
   * POST multipart/form-data con un archivo en `campo` (más campos de texto opcionales). Con
   * `archivo` null envía solo los campos de texto (adjunto opcional).
   */
  subirArchivo<T = unknown>(
    ruta: string,
    campo: string,
    archivo: ArchivoSubida | null,
    extras?: Record<string, string>,
    opciones?: OpcionesSubida,
  ): Promise<T>;
  get<T = unknown>(ruta: string): Promise<T>;
  post<T = unknown>(ruta: string, cuerpo?: unknown, opciones?: OpcionesPeticion): Promise<T>;
  postConEstado<T = unknown>(
    ruta: string,
    cuerpo?: unknown,
    opciones?: OpcionesPeticion,
  ): Promise<RespuestaConEstado<T>>;
  put<T = unknown>(ruta: string, cuerpo?: unknown): Promise<T>;
  patch<T = unknown>(ruta: string, cuerpo?: unknown): Promise<T>;
  delete<T = unknown>(ruta: string): Promise<T>;
  /**
   * Baja a `destino` un archivo que se pide con el token (los PDF sin URL firmada). Devuelve la uri local;
   * un error del servidor llega como ErrorApi, igual que en las demás peticiones.
   */
  descargar(ruta: string, destino: string, opciones?: OpcionesDescargaApi): Promise<string>;
  /** Pregunta si el servidor está despierto, si no se sabe. Al abrir la app, antes de pedir nada. */
  despertar(): Promise<void>;
}

function leerCuerpo(texto: string): unknown {
  if (texto === '') return undefined;
  try {
    return JSON.parse(texto);
  } catch {
    return texto;
  }
}

/** ¿Contestó nuestro servidor? Sus errores siempre traen `statusCode` y `codigo` (filtro global del backend). */
function esDelServidor(status: number, cuerpo: unknown): boolean {
  if (status >= 200 && status < 300) return true;
  if (typeof cuerpo !== 'object' || cuerpo === null) return false;
  const { statusCode, codigo } = cuerpo as Record<string, unknown>;
  return typeof statusCode === 'number' && typeof codigo === 'string';
}

function aErrorApi(status: number, cuerpo: unknown): ErrorApi {
  const objeto =
    typeof cuerpo === 'object' && cuerpo !== null ? (cuerpo as Record<string, unknown>) : {};
  const mensaje =
    typeof objeto.mensaje === 'string'
      ? objeto.mensaje
      : typeof objeto.message === 'string'
        ? objeto.message
        : '';
  return new ErrorApi({
    status,
    codigo: typeof objeto.codigo === 'string' ? objeto.codigo : null,
    mensaje,
    detalles: objeto.detalles,
  });
}

/** Endpoints públicos de acceso (/auth/*): un 401 ahí es "credenciales inválidas", no una sesión vencida. */
export function esRutaDeAcceso(ruta: string): boolean {
  return ruta.startsWith('/auth/');
}

export function crearClienteApi(opciones: OpcionesCliente = {}): ClienteApi {
  const fetchImpl = opciones.fetchImpl ?? ((url, init) => fetch(url, init));
  const obtenerToken = opciones.obtenerToken ?? (() => proveedorToken());
  const conexion = opciones.conexion ?? conexionDeLaApp;
  const subirImpl = opciones.subirImpl ?? subirNativo;
  const infoImpl = opciones.infoImpl ?? infoNativa;
  const armarImpl = opciones.armarImpl ?? armarFormulario;
  const descargarImpl =
    opciones.descargarImpl ?? descargarDelTelefono;
  const alRecibir401 =
    opciones.alRecibir401 ?? ((tokenEnviado: string) => manejador401(tokenEnviado));
  /** Lo último que dijo el borde, para el detalle técnico. */
  let ultimoDelBorde: number | null = null;
  let enCurso = 0;
  const fila: (() => void)[] = [];

  function urlBase(): string {
    const base = opciones.baseUrl ?? process.env.EXPO_PUBLIC_API_URL;
    if (!base) throw new Error('Falta EXPO_PUBLIC_API_URL (revisa el archivo .env).');
    return base.replace(/\/+$/, '');
  }

  /** Quién contestó: el servidor (y sigue despierto) o el borde. Lo demás se trata como siempre, sin contarlo. */
  function atender(status: number, cuerpo: unknown): void {
    if (esDelServidor(status, cuerpo)) conexion.respondio();
    else if (ESTADOS_DEL_BORDE.includes(status)) {
      ultimoDelBorde = status;
      throw new ErrorDespertando({ status, pudoLlegar: status !== 429 });
    }
  }

  async function preguntar(senal: AbortSignal): Promise<void> {
    const url = `${urlBase()}${RUTA_PARA_DESPERTAR}`;
    const control = new AbortController();
    const cortar = () => control.abort();
    senal.addEventListener('abort', cortar);
    const temporizador = setTimeout(cortar, TIMEOUT_PRIMERA_PETICION_MS);
    try {
      const respuesta = await fetchImpl(url, {
        method: 'GET',
        // Una respuesta guardada no dice si el servidor despertó.
        headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
        signal: control.signal,
      }).catch((causa: unknown) => {
        throw control.signal.aborted ? causa : new FallaDeRed();
      });
      const cuerpo = leerCuerpo(await respuesta.text());
      atender(respuesta.status, cuerpo);
      if (!esDelServidor(respuesta.status, cuerpo)) throw aErrorApi(respuesta.status, cuerpo);
    } finally {
      clearTimeout(temporizador);
      senal.removeEventListener('abort', cortar);
    }
  }

  /** Espera a `promesa` o a que la persona cancele. */
  function oCancelar<T>(promesa: Promise<T>, senal: AbortSignal | undefined): Promise<T> {
    if (!senal) return promesa;
    return new Promise<T>((resolver, rechazar) => {
      const alCancelar = () => rechazar(new ErrorCancelado());
      if (senal.aborted) return alCancelar();
      senal.addEventListener('abort', alCancelar);
      promesa
        .then(resolver, rechazar)
        .finally(() => senal.removeEventListener('abort', alCancelar));
      return undefined;
    });
  }

  /** Espera un lugar entre las que van a la vez. Quien lo recibe lo devuelve con `soltarTurno`. */
  function tomarTurno(): Promise<void> {
    if (enCurso < MAXIMO_A_LA_VEZ) {
      enCurso += 1;
      return Promise.resolve();
    }
    return new Promise((resolver) => fila.push(resolver));
  }

  function soltarTurno(): void {
    const siguiente = fila.shift();
    if (siguiente) siguiente();
    else enCurso -= 1;
  }

  interface Reglas {
    /** Una lectura se puede repetir siempre; una escritura, solo si se sabe que no llegó. */
    lectura: boolean;
    /** Las subidas no hacen fila. */
    conTurno: boolean;
    senal?: AbortSignal;
  }

  /**
   * Toda petición pasa por aquí: espera a que el servidor esté despierto, hace fila, se envía y, si tropieza y repetirla
   * no puede duplicar nada, vuelve a esperar. El tiempo de la petición empieza cuando sale, no mientras espera.
   */
  async function conServidor<T>(
    { lectura, conTurno, senal }: Reglas,
    enviar: (token: string | null) => Promise<T>,
  ): Promise<T> {
    urlBase(); // Sin dirección no hay a quién esperar: falla de una vez.
    const tokenInicial = await obtenerToken();
    for (let envios = 0; ; ) {
      if (conexion.dormida() && !(await oCancelar(conexion.esperar(preguntar), senal))) {
        throw new ErrorDespertando({ status: ultimoDelBorde, pudoLlegar: false });
      }
      if (conTurno) await tomarTurno();
      try {
        // Mientras hacía fila pudo volver a dormirse: no se gasta un envío en eso.
        if (conexion.dormida()) continue;
        const token = await obtenerToken();
        // La sesión cambió mientras esperaba: esto era de otra persona.
        if (tokenInicial !== null && token !== tokenInicial) throw new ErrorCancelado();
        envios += 1;
        return await enviar(token);
      } catch (error) {
        if (!esFallaDeConexion(error)) throw error;
        conexion.perdida();
        const sePuedeRepetir = lectura || !pudoLlegar(error);
        if (!sePuedeRepetir || envios > MAXIMO_REENVIOS) {
          // Lo que siga (mirar si quedó, por ejemplo) encuentra la pregunta ya hecha.
          void conexion.despertar(preguntar);
          throw error;
        }
      } finally {
        if (conTurno) soltarTurno();
      }
    }
  }

  interface Contenido {
    cuerpo?: BodyInit;
    /** Solo el JSON lo fija; en multipart lo calcula fetch (lleva el boundary). */
    tipoContenido?: string;
    /** Tiempo de espera propio (subidas); por defecto el de una petición normal. */
    tiempo?: number;
    /** Cabeceras extra; Authorization y Accept no se pisan y Content-Type lo calcula fetch. */
    encabezados?: Record<string, string>;
    /** Señal de la persona para cancelar el envío. */
    senal?: AbortSignal;
    /** Una subida no hace fila. */
    esSubida?: boolean;
  }

  async function ejecutarConEstado<T>(
    metodo: Metodo,
    ruta: string,
    envio: Contenido,
  ): Promise<RespuestaConEstado<T>> {
    if (envio.senal?.aborted) throw new ErrorCancelado();
    return conServidor(
      { lectura: metodo === 'GET', conTurno: !envio.esSubida, senal: envio.senal },
      (token) => enviarConFetch<T>(metodo, ruta, envio, token),
    );
  }

  async function enviarConFetch<T>(
    metodo: Metodo,
    ruta: string,
    envio: Contenido,
    token: string | null,
  ): Promise<RespuestaConEstado<T>> {
    const url = `${urlBase()}${ruta}`;
    if (envio.senal?.aborted) throw new ErrorCancelado();
    const controlador = new AbortController();
    let vencido = false;
    let cancelado = false;
    const temporizador = setTimeout(() => {
      vencido = true;
      controlador.abort();
    }, envio.tiempo ?? TIMEOUT_PETICION_MS);
    const alCancelar = () => {
      cancelado = true;
      controlador.abort();
    };
    envio.senal?.addEventListener('abort', alCancelar);

    try {
      const encabezados: Record<string, string> = {
        ...envio.encabezados,
        Accept: 'application/json',
      };
      if (token) encabezados.Authorization = `Bearer ${token}`;
      else delete encabezados.Authorization;
      delete encabezados['Content-Type'];
      if (envio.tipoContenido) encabezados['Content-Type'] = envio.tipoContenido;

      let status: number;
      let texto: string;
      try {
        const respuesta = await fetchImpl(url, {
          method: metodo,
          headers: encabezados,
          body: envio.cuerpo,
          signal: controlador.signal,
        });
        status = respuesta.status;
        texto = await respuesta.text();
      } catch (causa) {
        if (cancelado) throw new ErrorCancelado();
        throw vencido ? new ErrorTimeout(causa) : new ErrorSinConexion(causa);
      }

      const contenido = leerCuerpo(texto);
      atender(status, contenido);
      // Un 401 con token fuera de los endpoints de acceso es una sesión vencida o revocada.
      if (status === 401 && token && !esRutaDeAcceso(ruta)) alRecibir401(token);
      if (status < 200 || status >= 300) throw aErrorApi(status, contenido);
      return { status, cuerpo: contenido as T };
    } finally {
      clearTimeout(temporizador);
      envio.senal?.removeEventListener('abort', alCancelar);
    }
  }

  async function ejecutar<T>(metodo: Metodo, ruta: string, envio: Contenido): Promise<T> {
    return (await ejecutarConEstado<T>(metodo, ruta, envio)).cuerpo;
  }

  function solicitarConEstado<T>(
    metodo: Metodo,
    ruta: string,
    cuerpo?: unknown,
    opciones?: OpcionesPeticion,
  ): Promise<RespuestaConEstado<T>> {
    return ejecutarConEstado<T>(metodo, ruta, {
      ...(cuerpo === undefined
        ? {}
        : { cuerpo: JSON.stringify(cuerpo), tipoContenido: 'application/json' }),
      tiempo: opciones?.tiempo,
      encabezados: opciones?.encabezados,
    });
  }

  function solicitar<T>(
    metodo: Metodo,
    ruta: string,
    cuerpo?: unknown,
    opciones?: OpcionesPeticion,
  ): Promise<T> {
    return ejecutar<T>(metodo, ruta, {
      ...(cuerpo === undefined
        ? {}
        : { cuerpo: JSON.stringify(cuerpo), tipoContenido: 'application/json' }),
      tiempo: opciones?.tiempo,
      encabezados: opciones?.encabezados,
    });
  }

  /**
   * Sube el archivo con el cargador NATIVO (multipart): el fetch de React Native no logra enviar un
   * FormData con archivos locales en Android. Antes comprueba que el archivo exista, no esté vacío
   * y no pase de 10 MB.
   */
  async function subirArchivo<T>(
    ruta: string,
    campo: string,
    archivo: ArchivoSubida | null,
    extras?: Record<string, string>,
    opciones?: OpcionesSubida,
  ): Promise<T> {
    if (archivo === null) {
      // Adjunto opcional que no se eligió: solo los campos de texto, multipart y sin cargador nativo
      // (no hay archivo local que leer).
      const formulario = new FormData();
      for (const [nombre, valor] of Object.entries(extras ?? {})) formulario.append(nombre, valor);
      return ejecutar<T>('POST', ruta, {
        cuerpo: formulario,
        tiempo: opciones?.tiempo,
        encabezados: opciones?.encabezados,
        senal: opciones?.senal,
        esSubida: true,
      });
    }
    if (opciones?.senal?.aborted) throw new ErrorCancelado();

    const info = await infoImpl(archivo.uri).catch(() => null);
    if (info !== null) {
      if (!info.exists || !info.size) {
        throw new ErrorArchivo('ilegible', opciones?.mensajes?.ilegible);
      }
      if (info.size > (opciones?.tamanoMaximo ?? TAMANO_MAXIMO_FOTO_BYTES)) {
        throw new ErrorArchivo('grande', opciones?.mensajes?.grande);
      }
    }

    return conServidor({ lectura: false, conTurno: false, senal: opciones?.senal }, (token) =>
      enviarArchivo<T>(ruta, campo, archivo, extras, opciones, token),
    );
  }

  async function enviarArchivo<T>(
    ruta: string,
    campo: string,
    archivo: ArchivoSubida,
    extras: Record<string, string> | undefined,
    opciones: OpcionesSubida | undefined,
    token: string | null,
  ): Promise<T> {
    const encabezados: Record<string, string> = {
      ...opciones?.encabezados,
      Accept: 'application/json',
    };
    if (token) encabezados.Authorization = `Bearer ${token}`;
    else delete encabezados.Authorization;
    // Sin Content-Type: el cargador lo calcula con el boundary.
    delete encabezados['Content-Type'];
    let opcionesSubida: FileSystem.FileSystemUploadOptions = {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: campo,
      mimeType: archivo.type,
      headers: encabezados,
      ...(extras && Object.keys(extras).length > 0 ? { parameters: extras } : {}),
    };

    let uri = archivo.uri;
    const armado: FormularioArmado | null = opciones?.otro
      ? await armarImpl(extras ?? {}, [{ campo, archivo }, opciones.otro]).catch(() => null)
      : null;
    if (armado) {
      uri = armado.uri;
      opcionesSubida = {
        httpMethod: 'POST',
        uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
        headers: { ...encabezados, 'Content-Type': armado.tipoContenido },
      };
    }

    let cancelar: (() => Promise<void>) | null = null;
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const vencimiento = new Promise<never>((_resolver, rechazar) => {
      temporizador = setTimeout(() => {
        void cancelar?.().catch(() => undefined);
        rechazar(new ErrorTimeout());
      }, opciones?.tiempo ?? TIMEOUT_SUBIDA_MS);
    });
    // La persona cancela: se aborta la tarea nativa y se informa, sin tratarlo como error de red.
    let alCancelar: (() => void) | undefined;
    const cancelacion = new Promise<never>((_resolver, rechazar) => {
      alCancelar = () => {
        void cancelar?.().catch(() => undefined);
        rechazar(new ErrorCancelado());
      };
      opciones?.senal?.addEventListener('abort', alCancelar);
    });

    const registrar = (c: () => Promise<void>) => {
      cancelar = c;
    };
    const alProgreso = opciones?.alProgreso;
    const url = `${urlBase()}${ruta}`;
    let respuesta: RespuestaSubida;
    try {
      respuesta = await Promise.race([
        alProgreso
          ? subirImpl(url, uri, opcionesSubida, registrar, alProgreso)
          : subirImpl(url, uri, opcionesSubida, registrar),
        vencimiento,
        cancelacion,
      ]);
    } catch (causa) {
      if (causa instanceof ErrorTimeout || causa instanceof ErrorCancelado) throw causa;
      throw new ErrorSinConexion(causa);
    } finally {
      armado?.borrar();
      clearTimeout(temporizador);
      if (alCancelar) opciones?.senal?.removeEventListener('abort', alCancelar);
    }

    const contenido = leerCuerpo(respuesta.body);
    atender(respuesta.status, contenido);
    if (respuesta.status === 401 && token && !esRutaDeAcceso(ruta)) alRecibir401(token);
    if (respuesta.status < 200 || respuesta.status >= 300) {
      throw aErrorApi(respuesta.status, contenido);
    }
    return contenido as T;
  }

  function descargar(
    ruta: string,
    destino: string,
    opciones: OpcionesDescargaApi = {},
  ): Promise<string> {
    const { senal, unaVez = false } = opciones;
    return conServidor({ lectura: !unaVez, conTurno: true, senal }, (token) =>
      bajar(ruta, destino, token, opciones),
    );
  }

  async function bajar(
    ruta: string,
    destino: string,
    token: string | null,
    { senal, tiempo = TIMEOUT_SUBIDA_MS, acepta = 'application/pdf' }: OpcionesDescargaApi,
  ): Promise<string> {
    if (senal?.aborted) throw new ErrorCancelado();
    const headers: Record<string, string> = { Accept: acepta };
    if (token) headers.Authorization = `Bearer ${token}`;
    // Si se puede cancelar, también se corta al agotarse el tiempo: nada sigue bajando ni queda en el teléfono.
    const control = senal ? new AbortController() : undefined;
    const cortar = () => control?.abort();
    senal?.addEventListener('abort', cortar);
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const vencimiento = new Promise<never>((_resolver, rechazar) => {
      temporizador = setTimeout(() => {
        rechazar(new ErrorTimeout());
        cortar();
      }, tiempo);
    });
    let bajado: { status: number; uri: string };
    try {
      bajado = await Promise.race([
        oCancelar(
          descargarImpl(`${urlBase()}${ruta}`, destino, {
            headers,
            ...(control ? { senal: control.signal } : {}),
          }),
          senal,
        ),
        vencimiento,
      ]);
    } catch (causa) {
      if (causa instanceof ErrorTimeout || causa instanceof ErrorCancelado) throw causa;
      throw new ErrorSinConexion(causa);
    } finally {
      clearTimeout(temporizador);
      senal?.removeEventListener('abort', cortar);
    }
    if (bajado.status >= 200 && bajado.status < 300) {
      conexion.respondio();
      return bajado.uri;
    }
    // El cuerpo del error quedó escrito en el archivo: se lee y se borra.
    const texto = await FileSystem.readAsStringAsync(destino).catch(() => '');
    await FileSystem.deleteAsync(destino, { idempotent: true }).catch(() => undefined);
    const cuerpo = leerCuerpo(texto);
    atender(bajado.status, cuerpo);
    if (bajado.status === 401 && token) alRecibir401(token);
    throw aErrorApi(bajado.status, cuerpo);
  }

  return {
    solicitar,
    descargar,
    solicitarConEstado,
    subirArchivo,
    get: (ruta) => solicitar('GET', ruta),
    post: (ruta, cuerpo, opciones) => solicitar('POST', ruta, cuerpo, opciones),
    postConEstado: (ruta, cuerpo, opciones) =>
      solicitarConEstado('POST', ruta, cuerpo, opciones),
    put: (ruta, cuerpo) => solicitar('PUT', ruta, cuerpo),
    patch: (ruta, cuerpo) => solicitar('PATCH', ruta, cuerpo),
    delete: (ruta) => solicitar('DELETE', ruta),
    despertar: async () => {
      if (conexion.dormida()) await conexion.despertar(preguntar);
    },
  };
}

/** Cliente de toda la app. */
export const api = crearClienteApi();
