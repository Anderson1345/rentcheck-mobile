import { useQuery } from '@tanstack/react-query';

import { type Capacidades, obtenerCapacidades } from '../api/auth';

const TODO_APAGADO: Capacidades = { verificacion_correo: false, recuperacion_contrasena: false };

export const claveCapacidades = ['capacidades'] as const;

// Una sola consulta (y una sola caché) para las capacidades del servidor.
function useConsultaCapacidades() {
  return useQuery({
    queryKey: claveCapacidades,
    queryFn: obtenerCapacidades,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/**
 * ¿Hay un proveedor de IA configurado? (`ia.activa` de GET /auth/capacidades). Mientras carga, si falla o
 * si responde algo inesperado es false: el asistente no se ofrece, y nunca se bloquea nada por esto.
 */
export function useIaActiva(): boolean {
  const { data } = useConsultaCapacidades();
  return typeof data === 'object' && data !== null && data.ia?.activa === true;
}

/** `cargando`: todavía no se sabe. `apagado`: el servidor no lo tiene, lo apagó o no contestó algo que se entienda. */
export type EstadoPortal = 'cargando' | 'activo' | 'apagado' | 'sin-respuesta';

/** ¿Hay portal? Si no viene o es false, nada del portal se nota (R32). */
export function useEstadoPortal(): EstadoPortal {
  const { data, isPending } = useConsultaCapacidades();
  if (typeof data === 'object' && data !== null) return data.portal?.activo === true ? 'activo' : 'apagado';
  return isPending ? 'cargando' : 'sin-respuesta';
}

/** Para las entradas al portal: solo salen cuando se sabe que está activo. */
export const usePortalActivo = (): boolean => useEstadoPortal() === 'activo';

/**
 * Qué funciones dependen del proveedor de correo (verificación y recuperación de contraseña).
 * Mientras carga, si falla o si responde algo inesperado, se asume que ambas están apagadas: se
 * ocultan esas funciones, pero NUNCA se bloquea el acceso por esto.
 */
export function useCapacidades(): Capacidades {
  const { data } = useConsultaCapacidades();
  if (!data || typeof data !== 'object') return TODO_APAGADO;
  return {
    verificacion_correo: data.verificacion_correo === true,
    recuperacion_contrasena: data.recuperacion_contrasena === true,
  };
}
