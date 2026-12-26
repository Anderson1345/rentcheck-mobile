import type { Href } from 'expo-router';

type PantallaPropia =
  'editar' | 'pagos' | 'mes' | 'pago' | 'danos' | 'dano' | 'fotos' | 'invitar' | 'quien-arrienda';

/** Las pantallas de «Mi arriendo». La dirección de una invitación nunca va aquí. */
export const rutaPropia = (
  id: string,
  pantalla: PantallaPropia | null = null,
  params: Record<string, string> = {},
): Href =>
  ({
    pathname: `/mi-arriendo/[id]${pantalla ? `/${pantalla}` : ''}`,
    params: { id, ...params },
  }) as unknown as Href;
