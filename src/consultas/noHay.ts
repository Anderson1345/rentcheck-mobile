// Un 404 que es una respuesta («todavía no se ha repartido», «no hay saldo de antes»). Al volver a pedirlo, la consulta se
// queda un momento sin datos y sin error: aquí se recuerda, para que no se desarme lo que la persona está escribiendo.
import type { UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';

import { ErrorApi } from '../api/cliente';
import { esRutaDesconocida } from '../api/errores';

export function useNoHay({
  data,
  error,
  isPending,
}: Pick<UseQueryResult, 'data' | 'error' | 'isPending'>): boolean {
  const [sabido, setSabido] = useState(false);
  const loDice = error instanceof ErrorApi && error.status === 404 && !esRutaDesconocida(error);
  const ahora = loDice || (sabido && data === undefined && isPending);
  if (ahora !== sabido) setSabido(ahora);
  return ahora;
}
