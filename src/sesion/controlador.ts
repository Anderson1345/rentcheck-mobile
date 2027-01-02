// Estado de la sesión, sin React: así se prueba sin renderizar. SesionProvider lo expone a las
// pantallas con useSyncExternalStore.

import type { RespuestaAutenticacion } from '../api/auth';
import { limpiarAsistente } from '../asistente/memoria';
import { olvidarCharlas } from '../conversacion/memoria';
import { olvidarPendiente } from '../portal/pendiente';
import type { AlmacenSesion } from './almacen';
import { limpiarCodigoPendiente } from './codigoPendiente';
import { decodificarToken, estaVencido } from './jwt';
import type { AvisoSesion, DatosSesion, InstantaneaSesion, UsuarioSesion } from './tipos';

export interface OpcionesControlador {
  almacen: AlmacenSesion;
  /** Vacía la caché de TanStack Query al cerrar sesión (no debe quedar nada del usuario anterior). */
  limpiarCache: () => void;
  /**
   * Lo que solo se borra cuando la persona cierra la sesión a mano (el borrador de contrato). Si la
   * sesión venció (401) se conserva: al volver a entrar, quien lo lee comprueba de quién es.
   */
  alCerrarAMano?: () => Promise<void>;
  /** Reloj en milisegundos; se inyecta en las pruebas. */
  ahora?: () => number;
}

export interface ControladorSesion {
  obtener(): InstantaneaSesion;
  suscribir(oyente: () => void): () => void;
  /** Proveedor del token para el cliente de API. */
  obtenerToken(): string | null;
  /** Lee el almacén y decide el estado inicial. Hasta entonces el estado es "cargando". */
  arrancar(): Promise<void>;
  iniciarSesion(respuesta: RespuestaAutenticacion): Promise<void>;
  cerrarSesion(aviso?: AvisoSesion): Promise<void>;
  /**
   * Cambia el token de este celular por el que devuelve `pedir` (cerrar las demás sesiones) sin cerrar la sesión. El
   * viejo deja de servir antes de que llegue el nuevo: un 401 mientras tanto no cierra nada.
   */
  renovarToken(pedir: () => Promise<string>): Promise<void>;
  /** Un endpoint no público respondió 401 con ese token. */
  alRecibir401(tokenEnviado: string): void;
}

/** La respuesta del servidor no sirve para abrir una sesión (token ilegible, vencido o incoherente). */
export class ErrorRespuestaSesion extends Error {
  constructor() {
    super('La respuesta de acceso no es válida.');
    this.name = 'ErrorRespuestaSesion';
  }
}

function datosDeRespuesta(respuesta: RespuestaAutenticacion, ahoraMs: number): DatosSesion {
  const payload = decodificarToken(respuesta.access_token);
  if (!payload || estaVencido(payload.exp, ahoraMs)) throw new ErrorRespuestaSesion();

  // El rol sale del token. La respuesta debe traer el objeto que corresponde a ese rol.
  let usuario: UsuarioSesion;
  if (payload.rol === 'arrendador' && 'arrendador' in respuesta) {
    const { id, nombre, correo } = respuesta.arrendador;
    usuario = { id, nombre, correo };
  } else if (payload.rol === 'inquilino' && 'inquilino' in respuesta) {
    const { id, nombre, correo } = respuesta.inquilino;
    usuario = { id, nombre, correo };
  } else {
    throw new ErrorRespuestaSesion();
  }
  return { token: respuesta.access_token, rol: payload.rol, usuario };
}

export function crearControladorSesion({
  almacen,
  limpiarCache,
  alCerrarAMano,
  ahora = () => Date.now(),
}: OpcionesControlador): ControladorSesion {
  let token: string | null = null;
  let instantanea: InstantaneaSesion = { estado: 'cargando', usuario: null, aviso: null };
  const oyentes = new Set<() => void>();
  let renovando = false;
  let rechazado = false;

  function publicar(nueva: InstantaneaSesion) {
    instantanea = nueva;
    oyentes.forEach((oyente) => oyente());
  }

  async function intentar(accion: () => Promise<void>) {
    try {
      await accion();
    } catch {
      // El llavero puede fallar: la sesión sigue funcionando en memoria. No se registra nada
      // (el error podría traer datos de la sesión).
    }
  }

  async function cerrar(aviso: AvisoSesion) {
    token = null;
    // Un código de activación pendiente no debe sobrevivir a la sesión que se cierra.
    limpiarCodigoPendiente();
    // Ni lo que iba a hacer en el portal.
    olvidarPendiente();
    // La conversación con el asistente y sus borradores son de quien tenía la sesión.
    limpiarAsistente();
    // Ni lo que estaba por salir en sus conversaciones.
    olvidarCharlas();
    publicar({ estado: 'anonimo', usuario: null, aviso });
    await intentar(() => almacen.borrar());
    limpiarCache();
  }

  return {
    obtener: () => instantanea,

    suscribir(oyente) {
      oyentes.add(oyente);
      return () => {
        oyentes.delete(oyente);
      };
    },

    obtenerToken: () => token,

    async arrancar() {
      // En Android la app puede reabrirse sobre la misma memoria: lo de antes de cerrarla no vuelve.
      limpiarAsistente();
      const guardada = await almacen.leer();
      if (!guardada) {
        publicar({ estado: 'anonimo', usuario: null, aviso: null });
        return;
      }
      const payload = decodificarToken(guardada.token);
      if (!payload || payload.rol !== guardada.rol) {
        await cerrar(null);
        return;
      }
      if (estaVencido(payload.exp, ahora())) {
        await cerrar('SESION_VENCIDA');
        return;
      }
      token = guardada.token;
      publicar({ estado: payload.rol, usuario: guardada.usuario, aviso: null });
    },

    async iniciarSesion(respuesta) {
      const datos = datosDeRespuesta(respuesta, ahora());
      // Solo el inquilino vincula contratos con un código: en otra sesión no debe quedar pendiente.
      // Y solo quien busca pregunta, guarda o reporta.
      if (datos.rol === 'arrendador') {
        limpiarCodigoPendiente();
        olvidarPendiente();
      }
      token = datos.token;
      limpiarAsistente();
      publicar({ estado: datos.rol, usuario: datos.usuario, aviso: null });
      await intentar(() => almacen.guardar(datos));
    },

    async cerrarSesion(aviso = null) {
      await cerrar(aviso);
      if (alCerrarAMano) await intentar(alCerrarAMano);
    },

    async renovarToken(pedir) {
      const anterior = token;
      const { usuario } = instantanea;
      const rol = decodificarToken(anterior ?? '')?.rol;
      if (anterior === null || usuario === null || rol === undefined || renovando) return;
      renovando = true;
      rechazado = false;
      try {
        const nuevo = await pedir();
        // La sesión se cerró mientras tanto: el token nuevo no la revive.
        if (token !== anterior) return;
        const payload = decodificarToken(nuevo);
        if (!payload || payload.rol !== rol || estaVencido(payload.exp, ahora())) {
          await cerrar('SESION_VENCIDA');
          throw new ErrorRespuestaSesion();
        }
        token = nuevo;
        await intentar(() => almacen.guardar({ token: nuevo, rol, usuario }));
      } catch (error) {
        if (rechazado && token === anterior) await cerrar('SESION_VENCIDA');
        throw error;
      } finally {
        renovando = false;
      }
    },

    alRecibir401(tokenEnviado) {
      // Un 401 de un token que ya no es el actual (otra sesión, ya cerrada) no debe cerrar la nueva.
      if (token === null || tokenEnviado !== token) return;
      if (renovando) {
        rechazado = true;
        return;
      }
      void cerrar('SESION_VENCIDA');
    },
  };
}
