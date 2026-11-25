import type { EstadoSesion } from './tipos';

/** Las tres pantallas de inicio posibles (rutas reales de app/: ver su prueba de estructura). */
export type RutaInicio = '/panel' | '/mi-panel' | '/';

/**
 * El inicio de cada estado de la sesión: la ÚNICA fuente de "inicio por rol" (RP13-A). La usan el layout
 * raíz (`redirectTo` de cada grupo protegido: al iniciar o cerrar sesión, o con un enlace que no le toca a
 * ese rol) y la pantalla +not-found ("Ir al inicio").
 *
 * Los grupos de rol NO tienen una ruta "/" propia (sus inicios son /panel y /mi-panel): un index en ellos
 * chocaría con (auth)/index, la bienvenida. Por eso Expo Router necesita este destino explícito: sin él, al
 * fallar un guard manda a la ruta del grupo ("/(arrendador)"), que no tiene pantalla y cae en +not-found.
 */
export function rutaInicioPorRol(estado: EstadoSesion): RutaInicio {
  switch (estado) {
    case 'arrendador':
      return '/panel';
    case 'inquilino':
      return '/mi-panel';
    default:
      // Sin sesión (anónimo) o todavía cargando: la bienvenida.
      return '/';
  }
}
