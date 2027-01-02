// Por hacer: lo reemplaza EA3 P6. La forma queda fija para que el menú del chat (P3) ya lo monte.
import type { RolDeConversacion } from '../../../api/conversaciones';

export interface PropsCuidado {
  rol: RolDeConversacion;
  conversacionId: string;
  /** El del anuncio: reportar es de quien busca y va sobre el anuncio. */
  codigo: string;
  /** El primer nombre de la otra persona. */
  nombre: string;
  /** La bloqueé yo (`la_bloqueaste`). */
  bloqueada: boolean;
  /** Para cerrar el menú antes de abrir otra pantalla o al terminar. */
  cerrar: () => void;
}

/** Reportar, bloquear y quitar el bloqueo, dentro del menú «···» del chat. */
export function CuidadoEnLaCharla(_: PropsCuidado) {
  return null;
}
