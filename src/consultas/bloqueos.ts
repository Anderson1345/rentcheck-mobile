import { useQuery } from '@tanstack/react-query';

import { listarBloqueos, type RolDeConversacion } from '../api/conversaciones';
import { clavesConversaciones } from './clavesPortal';

/** A quién bloqueó esta persona. Cuelga de las conversaciones: bloquear o quitarlo la vuelve a pedir. */
export const useBloqueos = (rol: RolDeConversacion) =>
  useQuery({ queryKey: clavesConversaciones.bloqueos(rol), queryFn: () => listarBloqueos(rol) });
