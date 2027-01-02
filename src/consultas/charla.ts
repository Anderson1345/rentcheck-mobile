// Una conversación abierta. La consulta es una sola y nunca vuelve a pedir toda la conversación: si ya hay algo en memoria,
// pide lo que llegó después y lo agrega (conversacion/charla.ts). Por eso da igual quién la invalide (useEnvio lo hace).
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { ErrorApi } from '../api/cliente';
import { conexionDeLaApp } from '../api/conexion';
import {
  type Conversacion,
  marcarLeida,
  type Mensaje,
  obtenerConversacion,
  type PaginaDeConversaciones,
  type RolDeConversacion,
} from '../api/conversaciones';
import { esCodigo } from '../api/errores';
import {
  abrirCharla,
  type CharlaGuardada,
  pausaParaPreguntar,
  ponerCabeza,
  ponerEnviado,
  sinLoPrivado,
  traerAtras,
  traerNuevos,
  ultimoSeguro,
} from '../conversacion/charla';
import { mandarMensaje, reintentarMensajes } from '../conversacion/enviar';
import { leerEnEspera, reconocerEnviados, suscribirEnEspera } from '../conversacion/memoria';
import { clavesAlertas } from './alertas';
import { clavesConversaciones } from './clavesPortal';
import { useRefrescarAlEnfocar } from './enfoque';
import { useRefrescarAlVolverAPrimerPlano } from './primerPlano';

/** Con lo de hace menos no se vuelve a pedir al cambiar de pantalla. */
const RECIEN_MS = 5_000;
/** De a 100 mensajes nuevos por vuelta; los que falten llegan en la siguiente. */
const TANDAS_SEGUIDAS = 5;

const leer = <R extends RolDeConversacion>(cliente: QueryClient, rol: R, id: string) =>
  cliente.getQueryData<CharlaGuardada<R>>(clavesConversaciones.una(rol, id));
const poner = <R extends RolDeConversacion>(cliente: QueryClient, rol: R, id: string, cambio: (c: CharlaGuardada<R>) => CharlaGuardada<R>) =>
  cliente.setQueryData<CharlaGuardada<R>>(clavesConversaciones.una(rol, id), (c) => (c ? cambio(c) : c));

/**
 * Las listas que ya estaban en memoria dicen lo mismo que la conversación: cuántos hay sin leer, cómo va la visita y, sobre
 * todo, sin una dirección que ya no toca (R35). `viejas`: además se piden otra vez cuando se vean.
 */
function ponerEnListas<R extends RolDeConversacion>(
  cliente: QueryClient,
  rol: R,
  id: string,
  cambio: (c: Conversacion[R]) => Conversacion[R],
  { viejas }: { viejas: boolean },
) {
  for (const lista of cliente.getQueryCache().findAll({ queryKey: clavesConversaciones.listas(rol) })) {
    const { data, dataUpdatedAt, isInvalidated } = lista.state;
    const datos = data as { pages: PaginaDeConversaciones[R][] } | undefined;
    if (!datos) continue;
    const pages = datos.pages.map((p) => ({
      ...p,
      items: (p.items as Conversacion[R][]).map((c) => (c.id === id ? cambio(c) : c)),
    }));
    // No cuenta como recién pedida: lo demás de la lista sigue teniendo su edad.
    cliente.setQueryData(lista.queryKey, { ...datos, pages }, { updatedAt: dataUpdatedAt });
    if (viejas || isInvalidated) lista.invalidate();
  }
}

async function traerCharla<R extends RolDeConversacion>(cliente: QueryClient, rol: R, id: string): Promise<CharlaGuardada<R>> {
  const desdeElPrincipio = async () => {
    const charla = abrirCharla<R>(await obtenerConversacion(rol, id), Date.now());
    ponerEnListas(cliente, rol, id, () => charla.cabeza, { viejas: false });
    return charla;
  };
  try {
    if (!leer(cliente, rol, id)) return await desdeElPrincipio();
    for (let tanda = 1; ; tanda += 1) {
      const antes = leer(cliente, rol, id);
      if (!antes) return await desdeElPrincipio();
      const detalle = await obtenerConversacion(rol, id, { despuesDe: ultimoSeguro(antes) });
      // Mientras llegaba, la persona pudo escribir, responder a la visita o pedir los de atrás: manda lo de ahora.
      const ahora = leer(cliente, rol, id) ?? antes;
      const { charla, nuevos } = traerNuevos(ahora, detalle, { alDia: ahora.vuelta === antes.vuelta, ahora: Date.now() });
      const sabidos = new Set(ahora.sueltos.map((m) => m.id));
      reconocerEnviados(rol, id, nuevos.filter((m) => m.mio && !sabidos.has(m.id)));
      if (charla.novedadEn !== ahora.novedadEn) ponerEnListas(cliente, rol, id, () => charla.cabeza, { viejas: true });
      poner(cliente, rol, id, () => charla);
      if (!charla.faltanNuevos || tanda >= TANDAS_SEGUIDAS) return charla;
    }
  } catch (falla) {
    if (esCodigo(falla, 'CURSOR_INVALIDO')) return desdeElPrincipio();
    if (falla instanceof ErrorApi && falla.status === 404) {
      // Ya no es suya o el portal se apagó: no queda ni la dirección ni el celular.
      poner(cliente, rol, id, (c) => ({ ...c, cabeza: sinLoPrivado(c.cabeza) }));
      ponerEnListas(cliente, rol, id, sinLoPrivado, { viejas: true });
    }
    throw falla;
  }
}

/** Mientras el teléfono no lo diga (al arrancar), cuenta como al frente. */
const alFrenteAhora = (estado: string | null | undefined) => estado !== 'background' && estado !== 'inactive';

/** La pantalla es la que se ve y la app está al frente. */
export function useALaVista(): boolean {
  const [enfocada, setEnfocada] = useState(false);
  const [alFrente, setAlFrente] = useState(() => alFrenteAhora(AppState.currentState));
  useFocusEffect(
    useCallback(() => {
      setEnfocada(true);
      return () => setEnfocada(false);
    }, []),
  );
  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estado) => setAlFrente(alFrenteAhora(estado)));
    return () => suscripcion.remove();
  }, []);
  return enfocada && alFrente;
}

/** Contesta el servidor y hay red. Solo se mira: quien pregunta si ya despertó es api/conexion.ts. */
const hayServidor = () => {
  const { estado, sinInternet } = conexionDeLaApp.leer();
  return estado === 'despierto' && !sinInternet;
};

/**
 * `preguntando`: el chat está a la vista y se trae lo nuevo cada 10 segundos, más despacio si no pasa nada. Las demás
 * pantallas de la conversación solo se ponen al día al abrirlas.
 */
export function useCharla<R extends RolDeConversacion>(rol: R, id: string, { preguntando = false }: { preguntando?: boolean } = {}) {
  const cliente = useQueryClient();
  const contesta = useSyncExternalStore(conexionDeLaApp.suscribir, hayServidor);
  /** Al volver al chat se empieza otra vez por lo rápido. */
  const desde = useRef(0);
  useEffect(() => {
    if (preguntando) desde.current = Date.now();
  }, [preguntando]);
  const consulta = useQuery({
    queryKey: clavesConversaciones.una(rol, id),
    queryFn: () => traerCharla(cliente, rol, id),
    staleTime: RECIEN_MS,
    enabled: id !== '',
    refetchInterval: ({ state: { data, error } }) => {
      if (!preguntando || !contesta || !data || (error instanceof ErrorApi && error.status === 404)) return false;
      return pausaParaPreguntar(Date.now() - Math.max(data.novedadEn, desde.current));
    },
  });
  useRefrescarAlEnfocar(consulta);
  useRefrescarAlVolverAPrimerPlano(consulta);
  return consulta;
}

/** Los de más atrás, de a 30. */
export function useAtras<R extends RolDeConversacion>(rol: R, id: string) {
  const cliente = useQueryClient();
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const enCurso = useRef(false);
  async function traer() {
    const cursor = leer(cliente, rol, id)?.atras;
    if (!cursor || enCurso.current) return;
    enCurso.current = true;
    setCargando(true);
    setError(null);
    try {
      const detalle = await obtenerConversacion(rol, id, { cursor });
      poner(cliente, rol, id, (c) => (c.atras === cursor ? traerAtras(c, detalle) : c));
    } catch (falla) {
      setError(falla);
    } finally {
      enCurso.current = false;
      setCargando(false);
    }
  }
  return { traer: () => void traer(), cargando, error };
}

/** Cómo quedó la conversación después de algo que hizo la persona: se ve de una vez, aquí y en las listas. */
export function useAnotarCharla<R extends RolDeConversacion>(rol: R, id: string) {
  const cliente = useQueryClient();
  return useCallback(
    (cabeza: Conversacion[R]): Conversacion[R] => {
      poner(cliente, rol, id, (c) => ponerCabeza(c, cabeza, Date.now()));
      ponerEnListas(cliente, rol, id, () => cabeza, { viejas: false });
      return cabeza;
    },
    [cliente, rol, id],
  );
}

/** Lo que está por salir y lo que hay en la caja, con lo que los manda. */
export function useEnviarMensajes(rol: RolDeConversacion, id: string) {
  const cliente = useQueryClient();
  const enEspera = useSyncExternalStore(suscribirEnEspera, () => leerEnEspera(rol, id));
  const al = {
    alLlegar: (mensaje: Mensaje) => void poner(cliente, rol, id, (c) => ponerEnviado(c, mensaje, Date.now())),
    // Con el mensaje cambió a quién le toca: se trae con lo nuevo. Las listas, cuando se vean.
    alTerminar: () => {
      void cliente.invalidateQueries({ queryKey: clavesConversaciones.una(rol, id) });
      void cliente.invalidateQueries({ queryKey: clavesConversaciones.listas(rol), refetchType: 'none' });
    },
  };
  return {
    ...enEspera,
    mandar: (texto: string) => mandarMensaje(rol, id, texto, al),
    reintentar: () => reintentarMensajes(rol, id, al),
  };
}

/** Queda leída hasta el último que se vio, una vez por mensaje y solo si había sin leer. */
export function useMarcarLeida<R extends RolDeConversacion>(
  rol: R,
  id: string,
  { charla, viendoElFinal }: { charla: CharlaGuardada<R> | undefined; viendoElFinal: boolean },
) {
  const cliente = useQueryClient();
  const anotar = useAnotarCharla(rol, id);
  const marcado = useRef<string | null>(null);
  const hasta = charla ? ultimoSeguro(charla) : undefined;
  const faltan = (charla?.cabeza.sin_leer ?? 0) > 0;
  useEffect(() => {
    if (!viendoElFinal || !faltan || hasta === undefined || marcado.current === hasta) return;
    marcado.current = hasta;
    marcarLeida(rol, id, hasta).then(
      (cabeza) => {
        anotar(cabeza);
        // Sus avisos también quedaron leídos.
        void cliente.invalidateQueries({ queryKey: clavesAlertas.todos(rol), refetchType: 'none' });
      },
      () => {
        // Se vuelve a intentar con lo próximo que llegue o al volver a abrirla.
        if (marcado.current === hasta) marcado.current = null;
      },
    );
  }, [viendoElFinal, faltan, hasta, rol, id, anotar, cliente]);
}

/** La trae ya y dice cómo está, para saber si quedó algo que se envió sin recibir respuesta. null si tampoco se pudo. */
export function useRecargarCharla<R extends RolDeConversacion>(rol: R, id: string) {
  const cliente = useQueryClient();
  return async (): Promise<Conversacion[R] | null> => {
    try {
      await cliente.fetchQuery({ queryKey: clavesConversaciones.una(rol, id), queryFn: () => traerCharla(cliente, rol, id), retry: false, staleTime: 0 });
      return leer(cliente, rol, id)?.cabeza ?? null;
    } catch {
      return null;
    }
  };
}
