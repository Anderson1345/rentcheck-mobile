import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { marcarPortadaCambiada } from '../inmuebles/claveImagen';
import {
  actualizarInmueble,
  actualizarUnidad,
  type ArchivoFoto,
  type Inmueble,
  crearUnidad,
  completarInmueble,
  crearInmuebleConFoto,
  type DatosActualizarInmueble,
  type DatosActualizarUnidad,
  type DatosCrearInmueble,
  type DatosCrearUnidad,
  eliminarInmueble,
  eliminarUnidad,
  listarInmuebles,
  obtenerInmueble,
  quitarFotoPortada,
  type ResultadoCrearConFoto,
  subirFotoPortada,
  subirFotoUnidad,
  type TipoUnidad,
  type UnidadInmueble,
} from '../api/inmuebles';
import { BorradorIdempotente } from '../utilidades/borradorIdempotente';
import { clavesAnuncios } from './clavesPortal';
import { clavesPanel } from './panel';
import { useBorrarUnaVez, useSinRepetir } from './sinRepetir';

/**
 * Las URLs firmadas de las portadas expiran en 1 hora: los datos se consideran viejos a los 2
 * minutos (máximo permitido: 5) y se vuelven a pedir al montar o al volver a la pantalla. La caché
 * vive solo en memoria: no se persiste (la URL firmada no debe quedar guardada).
 */
export const STALE_TIME_INMUEBLES_MS = 2 * 60_000;

export const clavesInmuebles = {
  todos: ['inmuebles'] as const,
  lista: ['inmuebles', 'lista'] as const,
  detalle: (id: string) => ['inmuebles', 'detalle', id] as const,
};

export function useInmuebles(habilitada = true) {
  return useQuery({
    queryKey: clavesInmuebles.lista,
    queryFn: listarInmuebles,
    staleTime: STALE_TIME_INMUEBLES_MS,
    enabled: habilitada,
  });
}

/** Lo que ya está en caché, sin pedir nada. */
export function useInmueblesEnMemoria() {
  return useQuery({ queryKey: clavesInmuebles.lista, queryFn: listarInmuebles, enabled: false }).data;
}

/** `habilitada` en false evita pedir el detalle (p. ej. mientras se elimina el inmueble). */
export function useInmueble(id: string, habilitada = true) {
  return useQuery({
    queryKey: clavesInmuebles.detalle(id),
    queryFn: () => obtenerInmueble(id),
    staleTime: STALE_TIME_INMUEBLES_MS,
    enabled: habilitada,
  });
}

/** Tras cualquier cambio, la lista y todos los detalles abiertos se vuelven a pedir. */
function useInvalidarInmuebles() {
  const cliente = useQueryClient();
  return () => {
    // El anuncio sale de la ficha: lo que cambie aquí cambia allá y en lo que falta para publicar.
    void cliente.invalidateQueries({ queryKey: clavesAnuncios.todos });
    return cliente.invalidateQueries({ queryKey: clavesInmuebles.todos });
  };
}

const igual = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

const RECIEN_MS = 10 * 60_000;
/**
 * ¿Es el que se acaba de mandar? No es de los que ya tenía; sin saber cuáles tenía, se acaba de crear. Uno viejo con la misma
 * dirección o el mismo nombre nunca pasa por el nuevo.
 */
const esElNuevo = <T extends { id: string; creado_en: string }>(uno: T, deAntes: readonly T[] | undefined) =>
  deAntes
    ? !deAntes.some((a) => a.id === uno.id)
    : Math.abs(Date.now() - Date.parse(uno.creado_en)) < RECIEN_MS;

/**
 * Crea el inmueble y, si hay foto, la sube después. Si la foto falla el inmueble queda creado
 * (resultado con fotoSubida en false) y la lista se actualiza igual. `deAntes`: los que ya tenía.
 */
export function useCrearInmueble(deAntes?: readonly Inmueble[]) {
  const invalidar = useInvalidarInmuebles();
  const unaVez = useSinRepetir<ResultadoCrearConFoto>();
  const [borrador] = useState(() => new BorradorIdempotente());
  return useMutation({
    mutationFn: ({ datos, foto, tipo }: { datos: DatosCrearInmueble; foto?: ArchivoFoto; tipo?: TipoUnidad }) =>
      unaVez(
        () => crearInmuebleConFoto(datos, foto, tipo, borrador.claveDe(datos)),
        async () => {
          const ya = (await listarInmuebles())?.find(
            (i) =>
              esElNuevo(i, deAntes) &&
              igual(i.direccion, datos.direccion) &&
              igual(i.ciudad, datos.ciudad) &&
              igual(i.matricula_inmobiliaria, datos.matricula_inmobiliaria),
          );
          return ya && completarInmueble(ya, foto, tipo);
        },
      ),
    onSuccess: invalidar,
  });
}

export function useActualizarInmueble(id: string) {
  const invalidar = useInvalidarInmuebles();
  return useMutation({
    mutationFn: (cambios: DatosActualizarInmueble) => actualizarInmueble(id, cambios),
    onSuccess: invalidar,
  });
}

export function useSubirPortada(id: string) {
  const cliente = useQueryClient();
  const invalidar = useInvalidarInmuebles();
  return useMutation({
    mutationFn: (foto: ArchivoFoto) => subirFotoPortada(id, foto),
    onSuccess: (inmueble) => {
      // La respuesta ya trae el inmueble con la portada nueva: se ve al instante, sin esperar al refresco.
      // La ruta de la foto no cambia al reemplazarla: se renueva la clave de caché de la imagen.
      marcarPortadaCambiada(id);
      if (inmueble?.id) cliente.setQueryData(clavesInmuebles.detalle(id), inmueble);
      return invalidar();
    },
  });
}

export function useQuitarPortada(id: string) {
  const cliente = useQueryClient();
  const invalidar = useInvalidarInmuebles();
  return useMutation({
    mutationFn: () => quitarFotoPortada(id),
    onSuccess: async (inmueble) => {
      marcarPortadaCambiada(id);
      cliente.setQueryData(clavesInmuebles.detalle(id), inmueble);
      cliente.setQueryData<Inmueble[]>(clavesInmuebles.lista, (lista) =>
        lista?.map((i) => i.id === id ? inmueble : i),
      );
      await Promise.all([
        invalidar(),
        cliente.invalidateQueries({ queryKey: clavesPanel.todos }, { cancelRefetch: false }),
      ]);
    },
  });
}

export function useCrearUnidad(inmuebleId: string) {
  const cliente = useQueryClient();
  const invalidar = useInvalidarInmuebles();
  const unaVez = useSinRepetir<UnidadInmueble>();
  const [borrador] = useState(() => new BorradorIdempotente());
  // Las que tenía al guardar por primera vez: si se vuelve a pedir el inmueble, la que se perdió ya no es «de antes».
  const primeras = useRef<readonly UnidadInmueble[] | undefined>(undefined);
  return useMutation({
    mutationFn: (datos: DatosCrearUnidad) => {
      const antes = (primeras.current ??=
        cliente.getQueryData<Inmueble>(clavesInmuebles.detalle(inmuebleId))?.unidades);
      return unaVez(
        () => crearUnidad(inmuebleId, datos, borrador.claveDe(datos)),
        async () =>
          (await obtenerInmueble(inmuebleId)).unidades.find(
            (u) => esElNuevo(u, antes) && igual(u.nombre, datos.nombre),
          ),
      );
    },
    onSuccess: invalidar,
  });
}

export function useActualizarUnidad(inmuebleId: string, unidadId: string) {
  const invalidar = useInvalidarInmuebles();
  return useMutation({
    mutationFn: (cambios: DatosActualizarUnidad) => actualizarUnidad(inmuebleId, unidadId, cambios),
    onSuccess: invalidar,
  });
}

export function useEliminarUnidad(inmuebleId: string, unidadId: string) {
  const borrarUnaVez = useBorrarUnaVez();
  const invalidar = useInvalidarInmuebles();
  return useMutation({
    mutationFn: () => borrarUnaVez(() => eliminarUnidad(inmuebleId, unidadId)),
    // Sin esperar el refresco: la pantalla de la unidad vuelve al detalle de inmediato y no llega a
    // pedir una unidad que ya no existe.
    onSuccess: () => {
      void invalidar();
    },
  });
}

/** La clave de caché de la foto de una unidad lleva el prefijo "unidad:". */
export const claveFotoUnidad = (unidadId: string) => `unidad:${unidadId}`;

export function useSubirFotoUnidad(inmuebleId: string, unidadId: string) {
  const invalidar = useInvalidarInmuebles();
  return useMutation({
    mutationFn: (foto: ArchivoFoto) => subirFotoUnidad(inmuebleId, unidadId, foto),
    onSuccess: () => {
      // La ruta de la foto no cambia al reemplazarla: se renueva la clave de caché de la imagen.
      marcarPortadaCambiada(claveFotoUnidad(unidadId));
      return invalidar();
    },
  });
}

/**
 * Elimina el inmueble. Al éxito se quita su detalle de la caché ANTES de refrescar: pedirlo otra vez
 * daría 404. La pantalla debe dejar de consultarlo (useInmueble con habilitada en false) y volver a
 * la lista.
 */
export function useEliminarInmueble(inmuebleId: string) {
  const borrarUnaVez = useBorrarUnaVez();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: () => borrarUnaVez(() => eliminarInmueble(inmuebleId)),
    onSuccess: () => {
      cliente.removeQueries({ queryKey: clavesInmuebles.detalle(inmuebleId) });
      return cliente.invalidateQueries({ queryKey: clavesInmuebles.lista });
    },
  });
}
